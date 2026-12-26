import { db, getSettings, updateSettings } from '../db/database';
import type { BackupPayload, BackupSummary, Box, Item, Photo } from '../types';
import { saveOrShareFile } from './nativeFileService';

export type ProgressCallback = (percent: number, message: string) => void;

export async function buildBackupPayload(): Promise<BackupPayload> {
  const [boxes, items, photos, settings] = await Promise.all([
    db.boxes.toArray(),
    db.items.toArray(),
    db.photos.toArray(),
    getSettings(),
  ]);

  return {
    schemaVersion: 1,
    app: 'TrasteroQR',
    exportedAt: new Date().toISOString(),
    boxes,
    items,
    photos,
    settings: {
      weeklyReviewDay: settings.weeklyReviewDay,
      theme: settings.theme,
    },
  };
}

export function validateBackupPayload(raw: unknown): {
  valid: boolean;
  error?: string;
  payload?: BackupPayload;
} {
  if (!raw || typeof raw !== 'object') {
    return { valid: false, error: 'El archivo no contiene un objeto JSON válido.' };
  }
  const obj = raw as Record<string, unknown>;
  if (obj.app !== 'TrasteroQR') {
    return {
      valid: false,
      error: 'El archivo no corresponde a una copia de Trastero QR (campo "app" inválido).',
    };
  }
  if (!Array.isArray(obj.boxes) || !Array.isArray(obj.items)) {
    return {
      valid: false,
      error: 'Estructura inválida: faltan los arreglos "boxes" o "items".',
    };
  }
  const photos = Array.isArray(obj.photos) ? obj.photos : [];

  // Basic entity validation
  for (const b of obj.boxes) {
    if (!b || typeof b !== 'object' || typeof (b as Box).id !== 'string' || typeof (b as Box).name !== 'string') {
      return { valid: false, error: 'Se encontró una caja con formato inválido en la copia.' };
    }
  }
  for (const it of obj.items) {
    if (
      !it ||
      typeof it !== 'object' ||
      typeof (it as Item).id !== 'string' ||
      typeof (it as Item).boxId !== 'string' ||
      typeof (it as Item).name !== 'string'
    ) {
      return { valid: false, error: 'Se encontró un artículo con formato inválido en la copia.' };
    }
  }
  for (const ph of photos) {
    if (
      !ph ||
      typeof ph !== 'object' ||
      typeof (ph as Photo).id !== 'string' ||
      typeof (ph as Photo).dataUrl !== 'string'
    ) {
      return { valid: false, error: 'Se encontró una foto con formato inválido en la copia.' };
    }
  }

  return {
    valid: true,
    payload: {
      schemaVersion: typeof obj.schemaVersion === 'number' ? obj.schemaVersion : 1,
      app: 'TrasteroQR',
      exportedAt: typeof obj.exportedAt === 'string' ? obj.exportedAt : new Date().toISOString(),
      boxes: obj.boxes as Box[],
      items: obj.items as Item[],
      photos: photos as Photo[],
      settings: (obj.settings as BackupPayload['settings']) || undefined,
    },
  };
}

export function getBackupSummary(payload: BackupPayload): BackupSummary {
  const activeLoansCount =
    payload.items.filter((i) => i.status === 'loaned').length +
    payload.boxes.filter((b) => b.status === 'loaned').length;
  return {
    exportedAt: payload.exportedAt,
    boxesCount: payload.boxes.length,
    itemsCount: payload.items.length,
    activeLoansCount,
    photosCount: payload.photos.length,
  };
}

export async function restoreBackupReplace(
  payload: BackupPayload,
  onProgress?: ProgressCallback
): Promise<void> {
  onProgress?.(10, 'Limpiando base de datos local...');
  await db.transaction('rw', [db.boxes, db.items, db.photos], async () => {
    await db.boxes.clear();
    await db.items.clear();
    await db.photos.clear();
  });

  onProgress?.(35, `Restaurando ${payload.boxes.length} cajas...`);
  if (payload.boxes.length > 0) {
    await db.boxes.bulkPut(payload.boxes);
  }

  onProgress?.(60, `Restaurando ${payload.items.length} artículos...`);
  if (payload.items.length > 0) {
    await db.items.bulkPut(payload.items);
  }

  onProgress?.(80, `Restaurando ${payload.photos.length} fotos...`);
  if (payload.photos.length > 0) {
    // Write photos in chunks so UI stays responsive
    const chunkSize = 20;
    for (let i = 0; i < payload.photos.length; i += chunkSize) {
      const chunk = payload.photos.slice(i, i + chunkSize);
      await db.photos.bulkPut(chunk);
      const pct = 80 + Math.round(((i + chunk.length) / payload.photos.length) * 18);
      onProgress?.(pct, `Restaurando fotos (${Math.min(i + chunk.length, payload.photos.length)}/${payload.photos.length})...`);
    }
  }

  if (payload.settings) {
    await updateSettings({
      weeklyReviewDay: payload.settings.weeklyReviewDay,
      onboardingCompleted: true,
    });
  } else {
    await updateSettings({ onboardingCompleted: true });
  }

  onProgress?.(100, 'Restauración completada.');
}

function isNewer(incomingUpdatedAt: string | undefined, localUpdatedAt: string | undefined): boolean {
  const inTime = incomingUpdatedAt ? new Date(incomingUpdatedAt).getTime() : 0;
  const locTime = localUpdatedAt ? new Date(localUpdatedAt).getTime() : 0;
  return inTime > locTime;
}

export async function restoreBackupMerge(
  payload: BackupPayload,
  onProgress?: ProgressCallback
): Promise<{ boxesUpdated: number; itemsUpdated: number; photosAdded: number }> {
  onProgress?.(10, 'Analizando diferencias locales...');
  const [localBoxes, localItems, localPhotos] = await Promise.all([
    db.boxes.toArray(),
    db.items.toArray(),
    db.photos.toArray(),
  ]);

  const localBoxMap = new Map(localBoxes.map((b) => [b.id, b]));
  const localItemMap = new Map(localItems.map((i) => [i.id, i]));
  const localPhotoMap = new Map(localPhotos.map((p) => [p.id, p]));

  const boxesToPut: Box[] = [];
  for (const incoming of payload.boxes) {
    const local = localBoxMap.get(incoming.id);
    if (!local || isNewer(incoming.updatedAt, local.updatedAt)) {
      boxesToPut.push(incoming);
    }
  }

  const itemsToPut: Item[] = [];
  for (const incoming of payload.items) {
    const local = localItemMap.get(incoming.id);
    if (!local || isNewer(incoming.updatedAt, local.updatedAt)) {
      itemsToPut.push(incoming);
    }
  }

  const photosToPut: Photo[] = [];
  for (const incoming of payload.photos) {
    const local = localPhotoMap.get(incoming.id);
    if (!local || isNewer(incoming.updatedAt || incoming.createdAt, local.updatedAt || local.createdAt)) {
      photosToPut.push(incoming);
    }
  }

  onProgress?.(40, `Fusionando ${boxesToPut.length} cajas...`);
  if (boxesToPut.length > 0) await db.boxes.bulkPut(boxesToPut);

  onProgress?.(65, `Fusionando ${itemsToPut.length} artículos...`);
  if (itemsToPut.length > 0) await db.items.bulkPut(itemsToPut);

  onProgress?.(85, `Fusionando ${photosToPut.length} fotos...`);
  if (photosToPut.length > 0) await db.photos.bulkPut(photosToPut);

  await updateSettings({ onboardingCompleted: true });
  onProgress?.(100, 'Fusión completada.');

  return {
    boxesUpdated: boxesToPut.length,
    itemsUpdated: itemsToPut.length,
    photosAdded: photosToPut.length,
  };
}

export async function downloadLocalBackupJson(): Promise<void> {
  const payload = await buildBackupPayload();
  const json = JSON.stringify(payload, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const dateStamp = new Date().toISOString().slice(0, 10);
  const filename = `inventario_trastero_${dateStamp}.json`;
  await saveOrShareFile({
    filename,
    blob,
    mimeType: 'application/json',
    title: 'Copia de seguridad Trastero QR',
    share: true,
  });
}
