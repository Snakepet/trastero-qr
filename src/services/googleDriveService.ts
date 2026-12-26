import { updateSettings } from '../db/database';
import type { BackupPayload, BackupSummary, Photo } from '../types';
import {
  buildBackupPayload,
  getBackupSummary,
  restoreBackupMerge,
  validateBackupPayload,
  type ProgressCallback,
} from './backupService';

const PHOTO_BATCH_SIZE = 6;

interface DrivePhotoManifestEntry {
  id: string;
  entityType: 'box' | 'item';
  entityId: string;
  createdAt: string;
  updatedAt: string;
}

interface DriveBackupFileContent extends Omit<BackupPayload, 'photos'> {
  photos: Photo[];
  photoManifest?: DrivePhotoManifestEntry[];
}

export interface DriveBackupPreview {
  summary: BackupSummary;
  rawContent: DriveBackupFileContent;
}

export interface PingResult {
  ok: true;
  scriptVersion?: string;
  message?: string;
  folderName?: string;
  hasBackup?: boolean;
  lastExportedAt?: string | null;
  existingPhotoIds?: string[];
}

export function validateAppsScriptUrl(url: string): string {
  const cleanUrl = String(url || '').trim();
  if (!cleanUrl) {
    throw new Error('Pega primero la URL de Google Apps Script en Ajustes.');
  }
  let parsed: URL;
  try {
    parsed = new URL(cleanUrl);
  } catch {
    throw new Error(
      'URL inválida: usa el enlace HTTPS oficial de Google Apps Script (https://script.google.com/macros/s/.../exec).'
    );
  }
  const isAllowedHost =
    (parsed.hostname === 'script.google.com' &&
      (parsed.pathname.startsWith('/macros/s/') || parsed.pathname.startsWith('/a/macros/'))) ||
    parsed.hostname === 'script.googleusercontent.com';

  if (parsed.protocol !== 'https:' || !isAllowedHost) {
    throw new Error(
      'URL no permitida: solo se aceptan enlaces HTTPS oficiales de Google Apps Script (https://script.google.com/macros/s/.../exec).'
    );
  }
  return cleanUrl;
}

async function postToAppsScript<T = Record<string, unknown>>(
  url: string,
  payload: Record<string, unknown>
): Promise<T> {
  if (!navigator.onLine) {
    throw new Error('Sin conexión a internet. Conéctate para sincronizar con Google Drive.');
  }
  const cleanUrl = validateAppsScriptUrl(url);
  // Content-Type text/plain evita el preflight OPTIONS de CORS con Apps Script
  const resp = await fetch(cleanUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(payload),
  });
  const text = await resp.text();
  let data: Record<string, unknown>;
  try {
    data = JSON.parse(text) as Record<string, unknown>;
  } catch {
    throw new Error(`Respuesta inesperada del script (HTTP ${resp.status}). Verifica que implementaste como "Cualquier usuario".`);
  }
  if (!resp.ok || data.ok === false) {
    throw new Error(String(data.error || `Error de Google Apps Script (HTTP ${resp.status}).`));
  }
  return data as T;
}

export async function pingAppsScript(url: string, token = ''): Promise<PingResult> {
  return postToAppsScript<PingResult>(url, {
    action: 'ping',
    token: token.trim(),
  });
}

/**
 * Sube la copia completa a Google Drive vía Apps Script:
 *  1. Pide listPhotos para no re-subir fotos ya existentes en photos/
 *  2. Sube fotos nuevas en lotes de 6
 *  3. Guarda inventario_backup.json con photoManifest
 */
export async function uploadBackupToDrive(
  url: string,
  token = '',
  onProgress?: ProgressCallback
): Promise<{ exportedAt: string; uploadedPhotos: number }> {
  const cleanToken = token.trim();
  onProgress?.(5, 'Preparando inventario local...');
  const payload = await buildBackupPayload();

  onProgress?.(18, 'Comprobando fotos existentes en Drive...');
  const listResp = await postToAppsScript<{ photoIds?: string[] }>(url, {
    action: 'listPhotos',
    token: cleanToken,
  });
  const existingSet = new Set(Array.isArray(listResp.photoIds) ? listResp.photoIds : []);

  const missingPhotos = payload.photos.filter((ph) => !existingSet.has(ph.id));
  let uploadedPhotos = 0;

  if (missingPhotos.length > 0) {
    for (let i = 0; i < missingPhotos.length; i += PHOTO_BATCH_SIZE) {
      const batch = missingPhotos.slice(i, i + PHOTO_BATCH_SIZE).map((ph) => ({
        id: ph.id,
        dataUrl: ph.dataUrl,
      }));
      const res = await postToAppsScript<{ uploadedCount?: number }>(url, {
        action: 'uploadPhotos',
        token: cleanToken,
        photos: batch,
      });
      uploadedPhotos += res.uploadedCount ?? batch.length;
      const done = Math.min(i + batch.length, missingPhotos.length);
      const pct = 20 + Math.round((done / missingPhotos.length) * 60);
      onProgress?.(pct, `Subiendo fotos nuevas (${done}/${missingPhotos.length})...`);
    }
  } else {
    onProgress?.(75, 'Todas las fotos ya están en Drive.');
  }

  onProgress?.(85, 'Guardando inventario_backup.json...');
  const photoManifest: DrivePhotoManifestEntry[] = payload.photos.map((ph) => ({
    id: ph.id,
    entityType: ph.entityType,
    entityId: ph.entityId,
    createdAt: ph.createdAt,
    updatedAt: ph.updatedAt,
  }));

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

  await postToAppsScript(url, {
    action: 'saveBackup',
    token: cleanToken,
    backup: driveBackupContent,
  });

  await updateSettings({
    lastDriveBackupAt: payload.exportedAt,
    lastDriveSyncAt: payload.exportedAt,
  });

  onProgress?.(100, 'Copia guardada en Google Drive.');
  return { exportedAt: payload.exportedAt, uploadedPhotos };
}

/**
 * Descarga solo inventario_backup.json para mostrar el modal de previsualización
 * antes de descargar las fotos o tocar IndexedDB.
 */
export async function previewDriveBackup(
  url: string,
  token = '',
  onProgress?: ProgressCallback
): Promise<DriveBackupPreview> {
  onProgress?.(15, 'Conectando con Google Apps Script...');
  const res = await postToAppsScript<{ backup?: DriveBackupFileContent }>(url, {
    action: 'preview',
    token: token.trim(),
  });

  onProgress?.(70, 'Validando copia remota...');
  const parsed = res.backup;
  if (!parsed) {
    throw new Error('No se encontró "inventario_backup.json" en tu Google Drive.');
  }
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
  };
}

/**
 * Descarga las fotos referenciadas en el manifiesto de Drive por lotes
 * y arma un BackupPayload completo.
 */
export async function materializeDriveBackup(
  url: string,
  token = '',
  preview: DriveBackupPreview,
  onProgress?: ProgressCallback
): Promise<BackupPayload> {
  const cleanToken = token.trim();
  const photos: Photo[] = [...(preview.rawContent.photos || [])];
  const manifest = preview.rawContent.photoManifest || [];

  if (manifest.length > 0) {
    const manifestMap = new Map(manifest.map((entry) => [entry.id, entry]));
    const allIds = manifest.map((m) => m.id);

    for (let i = 0; i < allIds.length; i += PHOTO_BATCH_SIZE) {
      const batchIds = allIds.slice(i, i + PHOTO_BATCH_SIZE);
      const res = await postToAppsScript<{ photos?: { id: string; dataUrl: string }[] }>(url, {
        action: 'downloadPhotos',
        token: cleanToken,
        photoIds: batchIds,
      });

      const fetched = Array.isArray(res.photos) ? res.photos : [];
      for (const f of fetched) {
        const meta = manifestMap.get(f.id);
        if (meta && f.dataUrl) {
          photos.push({
            id: meta.id,
            entityType: meta.entityType,
            entityId: meta.entityId,
            dataUrl: f.dataUrl,
            createdAt: meta.createdAt,
            updatedAt: meta.updatedAt,
          });
        }
      }

      const done = Math.min(i + batchIds.length, allIds.length);
      const pct = Math.round((done / allIds.length) * 100);
      onProgress?.(pct, `Descargando fotos (${done}/${allIds.length})...`);
    }
  } else {
    onProgress?.(100, 'Sin fotos pendientes de descarga.');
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
 *  1. Si existe copia en Drive, la descarga y fusiona con IndexedDB por updatedAt.
 *  2. Sube el estado fusionado a Drive.
 */
export async function syncWithDrive(
  url: string,
  token = '',
  onProgress?: ProgressCallback
): Promise<{ syncedAt: string; boxesUpdated: number; itemsUpdated: number; uploadedPhotos: number }> {
  let boxesUpdated = 0;
  let itemsUpdated = 0;

  onProgress?.(5, 'Comprobando copia remota en Google Drive...');
  let preview: DriveBackupPreview | null = null;
  try {
    preview = await previewDriveBackup(url, token, (p, m) => onProgress?.(Math.round(p * 0.2), m));
  } catch (err) {
    const msg = err instanceof Error ? err.message : '';
    if (!msg.includes('No se encontró')) {
      throw err;
    }
  }

  if (preview) {
    const fullRemote = await materializeDriveBackup(url, token, preview, (p, m) =>
      onProgress?.(20 + Math.round(p * 0.35), m)
    );
    const merged = await restoreBackupMerge(fullRemote, (p, m) =>
      onProgress?.(55 + Math.round(p * 0.15), m)
    );
    boxesUpdated = merged.boxesUpdated;
    itemsUpdated = merged.itemsUpdated;
  }

  const uploaded = await uploadBackupToDrive(url, token, (p, m) =>
    onProgress?.(70 + Math.round(p * 0.3), m)
  );

  return {
    syncedAt: uploaded.exportedAt,
    boxesUpdated,
    itemsUpdated,
    uploadedPhotos: uploaded.uploadedPhotos,
  };
}
