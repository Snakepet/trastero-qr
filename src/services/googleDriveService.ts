import { updateSettings } from '../db/database';
import type { BackupPayload, BackupSummary, Photo } from '../types';
import {
  buildBackupPayload,
  getBackupSummary,
  restoreBackupMerge,
  validateBackupPayload,
  type ProgressCallback,
} from './backupService';

const DRIVE_FOLDER_NAME = 'Inventario_Trastero_App';
const DRIVE_PHOTOS_FOLDER = 'photos';
const DRIVE_BACKUP_FILENAME = 'inventario_backup.json';
const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file';

interface DrivePhotoManifestEntry {
  id: string;
  entityType: 'box' | 'item';
  entityId: string;
  createdAt: string;
  updatedAt: string;
  driveFileId?: string;
}

interface DriveBackupFileContent extends Omit<BackupPayload, 'photos'> {
  photos: Photo[]; // Optional inline fallback (empty when stored in photos/ folder)
  photoManifest?: DrivePhotoManifestEntry[];
}

interface GoogleTokenResponse {
  access_token?: string;
  error?: string;
  error_description?: string;
  expires_in?: number;
}

interface GoogleAccountsOAuth2 {
  initTokenClient: (config: {
    client_id: string;
    scope: string;
    callback: (resp: GoogleTokenResponse) => void;
  }) => {
    requestAccessToken: (opts?: { prompt?: string }) => void;
  };
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        oauth2?: GoogleAccountsOAuth2;
      };
    };
  }
}

let cachedToken: { token: string; expiresAt: number } | null = null;

export function clearDriveTokenCache(): void {
  cachedToken = null;
}

export async function requestDriveAccessToken(clientId: string): Promise<string> {
  if (!navigator.onLine) {
    throw new Error('Sin conexión a internet. Conéctate para sincronizar con Google Drive.');
  }
  const trimmedId = clientId.trim();
  if (!trimmedId) {
    throw new Error(
      'Falta configurar el Google OAuth Client ID en Ajustes. Consulta las instrucciones en Ajustes.'
    );
  }
  if (cachedToken && Date.now() < cachedToken.expiresAt - 60_000) {
    return cachedToken.token;
  }

  const oauth2 = window.google?.accounts?.oauth2;
  if (!oauth2) {
    throw new Error(
      'Google Identity Services aún no ha cargado. Verifica tu conexión y recarga la página.'
    );
  }

  return new Promise((resolve, reject) => {
    const client = oauth2.initTokenClient({
      client_id: trimmedId,
      scope: DRIVE_SCOPE,
      callback: (resp) => {
        if (resp.error || !resp.access_token) {
          reject(
            new Error(
              resp.error_description || resp.error || 'Autorización de Google Drive cancelada.'
            )
          );
          return;
        }
        cachedToken = {
          token: resp.access_token,
          expiresAt: Date.now() + (resp.expires_in || 3600) * 1000,
        };
        resolve(resp.access_token);
      },
    });
    client.requestAccessToken({ prompt: '' });
  });
}

async function driveFetch(token: string, url: string, init?: RequestInit): Promise<Response> {
  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(init?.headers || {}),
    },
  });
  if (res.status === 401) {
    cachedToken = null;
    throw new Error('La sesión de Google Drive caducó. Vuelve a intentarlo.');
  }
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Error de Google Drive (${res.status}): ${text.slice(0, 200)}`);
  }
  return res;
}

async function findFolder(
  token: string,
  name: string,
  parentId?: string
): Promise<string | null> {
  const parentFilter = parentId ? ` and '${parentId}' in parents` : ` and 'root' in parents`;
  const q = `mimeType='application/vnd.google-apps.folder' and name='${name}' and trashed=false${parentFilter}`;
  const url = `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(q)}&fields=files(id,name)&spaces=drive`;
  const res = await driveFetch(token, url);
  const data = (await res.json()) as { files?: { id: string; name: string }[] };
  return data.files?.[0]?.id || null;
}

async function createFolder(
  token: string,
  name: string,
  parentId?: string
): Promise<string> {
  const metadata: Record<string, unknown> = {
    name,
    mimeType: 'application/vnd.google-apps.folder',
  };
  if (parentId) metadata.parents = [parentId];
  const res = await driveFetch(token, 'https://www.googleapis.com/drive/v3/files?fields=id', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(metadata),
  });
  const data = (await res.json()) as { id: string };
  return data.id;
}

async function ensureAppFolders(token: string): Promise<{ rootId: string; photosId: string }> {
  let rootId = await findFolder(token, DRIVE_FOLDER_NAME);
  if (!rootId) {
    rootId = await createFolder(token, DRIVE_FOLDER_NAME);
  }
  let photosId = await findFolder(token, DRIVE_PHOTOS_FOLDER, rootId);
  if (!photosId) {
    photosId = await createFolder(token, DRIVE_PHOTOS_FOLDER, rootId);
  }
  return { rootId, photosId };
}

async function listFilesInFolder(
  token: string,
  folderId: string
): Promise<{ id: string; name: string }[]> {
  const all: { id: string; name: string }[] = [];
  let pageToken: string | undefined;
  do {
    const q = `'${folderId}' in parents and trashed=false`;
    const url =
      `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(q)}` +
      `&fields=nextPageToken,files(id,name)&pageSize=1000` +
      (pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : '');
    const res = await driveFetch(token, url);
    const data = (await res.json()) as {
      files?: { id: string; name: string }[];
      nextPageToken?: string;
    };
    if (data.files) all.push(...data.files);
    pageToken = data.nextPageToken;
  } while (pageToken);
  return all;
}

async function uploadMultipartFile(
  token: string,
  options: {
    fileId?: string;
    name: string;
    parentId?: string;
    mimeType: string;
    content: string;
  }
): Promise<string> {
  const boundary = '-------TrasteroQRBoundary' + Math.random().toString(36).slice(2);
  const metadata: Record<string, unknown> = {
    name: options.name,
    mimeType: options.mimeType,
  };
  if (!options.fileId && options.parentId) {
    metadata.parents = [options.parentId];
  }

  const body =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    `${JSON.stringify(metadata)}\r\n` +
    `--${boundary}\r\n` +
    `Content-Type: ${options.mimeType}\r\n\r\n` +
    `${options.content}\r\n` +
    `--${boundary}--`;

  const url = options.fileId
    ? `https://www.googleapis.com/upload/drive/v3/files/${options.fileId}?uploadType=multipart&fields=id`
    : `https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id`;

  const res = await driveFetch(token, url, {
    method: options.fileId ? 'PATCH' : 'POST',
    headers: {
      'Content-Type': `multipart/related; boundary=${boundary}`,
    },
    body,
  });
  const data = (await res.json()) as { id: string };
  return data.id;
}

async function downloadFileText(token: string, fileId: string): Promise<string> {
  const res = await driveFetch(
    token,
    `https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`
  );
  return res.text();
}

/**
 * Sube la copia completa a Google Drive:
 * - Solo sube fotos nuevas a Inventario_Trastero_App/photos/ (no re-sube las ya existentes)
 * - Guarda inventario_backup.json en Inventario_Trastero_App/
 */
export async function uploadBackupToDrive(
  clientId: string,
  onProgress?: ProgressCallback
): Promise<{ exportedAt: string; uploadedPhotos: number }> {
  onProgress?.(5, 'Conectando con Google Drive...');
  const token = await requestDriveAccessToken(clientId);

  onProgress?.(15, 'Buscando carpeta Inventario_Trastero_App...');
  const { rootId, photosId } = await ensureAppFolders(token);

  onProgress?.(25, 'Preparando inventario local...');
  const payload = await buildBackupPayload();

  onProgress?.(35, 'Comprobando fotos ya existentes en Drive...');
  const existingPhotoFiles = await listFilesInFolder(token, photosId);
  const existingPhotoMap = new Map(existingPhotoFiles.map((f) => [f.name, f.id]));

  const photoManifest: DrivePhotoManifestEntry[] = [];
  let uploadedPhotos = 0;

  for (let i = 0; i < payload.photos.length; i++) {
    const ph = payload.photos[i];
    const fileName = `${ph.id}.txt`;
    let driveFileId = existingPhotoMap.get(fileName);
    if (!driveFileId) {
      driveFileId = await uploadMultipartFile(token, {
        name: fileName,
        parentId: photosId,
        mimeType: 'text/plain',
        content: ph.dataUrl,
      });
      uploadedPhotos++;
    }
    photoManifest.push({
      id: ph.id,
      entityType: ph.entityType,
      entityId: ph.entityId,
      createdAt: ph.createdAt,
      updatedAt: ph.updatedAt,
      driveFileId,
    });

    if (payload.photos.length > 0) {
      const pct = 35 + Math.round(((i + 1) / payload.photos.length) * 45);
      onProgress?.(pct, `Sincronizando fotos (${i + 1}/${payload.photos.length})...`);
    }
  }

  onProgress?.(85, 'Subiendo inventario_backup.json...');
  const driveBackupContent: DriveBackupFileContent = {
    schemaVersion: payload.schemaVersion,
    app: 'TrasteroQR',
    exportedAt: payload.exportedAt,
    boxes: payload.boxes,
    items: payload.items,
    photos: [],
    photoManifest,
    settings: payload.settings,
  };

  const rootFiles = await listFilesInFolder(token, rootId);
  const existingBackupFile = rootFiles.find((f) => f.name === DRIVE_BACKUP_FILENAME);

  await uploadMultipartFile(token, {
    fileId: existingBackupFile?.id,
    name: DRIVE_BACKUP_FILENAME,
    parentId: rootId,
    mimeType: 'application/json',
    content: JSON.stringify(driveBackupContent),
  });

  await updateSettings({
    lastDriveBackupAt: payload.exportedAt,
    lastDriveSyncAt: payload.exportedAt,
  });

  onProgress?.(100, 'Copia guardada en Google Drive.');
  return { exportedAt: payload.exportedAt, uploadedPhotos };
}

export interface DriveBackupPreview {
  summary: BackupSummary;
  rawContent: DriveBackupFileContent;
  photosFolderId: string;
}

/**
 * Descarga solo inventario_backup.json para mostrar el modal de previsualización
 * antes de descargar las fotos o tocar IndexedDB.
 */
export async function previewDriveBackup(
  clientId: string,
  onProgress?: ProgressCallback
): Promise<DriveBackupPreview> {
  onProgress?.(10, 'Conectando con Google Drive...');
  const token = await requestDriveAccessToken(clientId);

  onProgress?.(35, 'Buscando copia en Inventario_Trastero_App...');
  const rootId = await findFolder(token, DRIVE_FOLDER_NAME);
  if (!rootId) {
    throw new Error(`No se encontró la carpeta "${DRIVE_FOLDER_NAME}" en tu Google Drive.`);
  }
  const rootFiles = await listFilesInFolder(token, rootId);
  const backupFile = rootFiles.find((f) => f.name === DRIVE_BACKUP_FILENAME);
  if (!backupFile) {
    throw new Error(`No se encontró "${DRIVE_BACKUP_FILENAME}" dentro de ${DRIVE_FOLDER_NAME}.`);
  }

  const photosFolderId = (await findFolder(token, DRIVE_PHOTOS_FOLDER, rootId)) || '';

  onProgress?.(70, 'Leyendo metadatos de la copia...');
  const text = await downloadFileText(token, backupFile.id);
  const parsed = JSON.parse(text) as DriveBackupFileContent;
  const check = validateBackupPayload({ ...parsed, photos: parsed.photos || [] });
  if (!check.valid || !check.payload) {
    throw new Error(check.error || 'La copia en Google Drive tiene un formato inválido.');
  }

  const photosCount = parsed.photoManifest?.length ?? parsed.photos?.length ?? 0;
  const baseSummary = getBackupSummary(check.payload);
  onProgress?.(100, 'Previsualización lista.');

  return {
    summary: {
      ...baseSummary,
      photosCount,
    },
    rawContent: parsed,
    photosFolderId,
  };
}

/**
 * Descarga las fotos referenciadas en el manifiesto de Drive y arma un BackupPayload completo.
 */
export async function materializeDriveBackup(
  clientId: string,
  preview: DriveBackupPreview,
  onProgress?: ProgressCallback
): Promise<BackupPayload> {
  const token = await requestDriveAccessToken(clientId);
  const photos: Photo[] = [...(preview.rawContent.photos || [])];

  const manifest = preview.rawContent.photoManifest || [];
  if (manifest.length > 0) {
    const fileMap = new Map<string, string>();
    if (preview.photosFolderId) {
      const files = await listFilesInFolder(token, preview.photosFolderId);
      for (const f of files) {
        fileMap.set(f.name, f.id);
      }
    }

    for (let i = 0; i < manifest.length; i++) {
      const entry = manifest[i];
      const fileId = entry.driveFileId || fileMap.get(`${entry.id}.txt`);
      if (fileId) {
        try {
          const dataUrl = await downloadFileText(token, fileId);
          photos.push({
            id: entry.id,
            entityType: entry.entityType,
            entityId: entry.entityId,
            dataUrl,
            createdAt: entry.createdAt,
            updatedAt: entry.updatedAt,
          });
        } catch {
          // Skip missing/corrupted individual photo without aborting restore
        }
      }
      const pct = Math.round(((i + 1) / manifest.length) * 70);
      onProgress?.(pct, `Descargando fotos desde Drive (${i + 1}/${manifest.length})...`);
    }
  }

  return {
    schemaVersion: preview.rawContent.schemaVersion || 1,
    app: 'TrasteroQR',
    exportedAt: preview.rawContent.exportedAt,
    boxes: preview.rawContent.boxes,
    items: preview.rawContent.items,
    photos,
    settings: preview.rawContent.settings,
  };
}

/**
 * Sincronización bidireccional segura por updatedAt:
 * 1. Si existe copia en Drive, la descarga y fusiona con IndexedDB por updatedAt.
 * 2. Sube el estado resultante a Drive.
 */
export async function syncWithDrive(
  clientId: string,
  onProgress?: ProgressCallback
): Promise<{ syncedAt: string; boxesUpdated: number; itemsUpdated: number; uploadedPhotos: number }> {
  let boxesUpdated = 0;
  let itemsUpdated = 0;

  onProgress?.(5, 'Comprobando copia remota en Google Drive...');
  let preview: DriveBackupPreview | null = null;
  try {
    preview = await previewDriveBackup(clientId, (p, m) => onProgress?.(Math.round(p * 0.25), m));
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    if (!msg.includes('No se encontró')) {
      throw err;
    }
  }

  if (preview) {
    const fullRemote = await materializeDriveBackup(clientId, preview, (p, m) =>
      onProgress?.(25 + Math.round(p * 0.35), m)
    );
    const merged = await restoreBackupMerge(fullRemote, (p, m) =>
      onProgress?.(60 + Math.round(p * 0.15), m)
    );
    boxesUpdated = merged.boxesUpdated;
    itemsUpdated = merged.itemsUpdated;
  }

  const uploaded = await uploadBackupToDrive(clientId, (p, m) =>
    onProgress?.(75 + Math.round(p * 0.25), m)
  );

  return {
    syncedAt: uploaded.exportedAt,
    boxesUpdated,
    itemsUpdated,
    uploadedPhotos: uploaded.uploadedPhotos,
  };
}
