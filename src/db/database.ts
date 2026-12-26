import Dexie, { type EntityTable } from 'dexie';
import { CONTAINER_TYPES, type AppSettings, type Box, type ContainerType, type Item, type LoanInfo, type Photo } from '../types';

export class TrasteroDatabase extends Dexie {
  boxes!: EntityTable<Box, 'id'>;
  items!: EntityTable<Item, 'id'>;
  photos!: EntityTable<Photo, 'id'>;
  settings!: EntityTable<AppSettings, 'id'>;

  constructor() {
    super('TrasteroQRDB');
    this.version(1).stores({
      boxes: 'id, name, location, category, updatedAt',
      items: 'id, boxId, name, status, *tags, updatedAt',
      photos: 'id, entityType, entityId, createdAt, updatedAt',
      settings: 'id',
    });
  }
}

export const db = new TrasteroDatabase();

export const DEFAULT_SETTINGS: AppSettings = {
  id: 'singleton',
  theme: 'dark',
  appsScriptUrl: '',
  appsScriptToken: '',
  weeklyReviewDay: 0,
  onboardingCompleted: false,
};

export function normalizeText(text: string): string {
  return (text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

export function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export async function getSettings(): Promise<AppSettings> {
  const existing = await db.settings.get('singleton');
  if (existing) return existing;
  await db.settings.put(DEFAULT_SETTINGS);
  return DEFAULT_SETTINGS;
}

export async function updateSettings(partial: Partial<AppSettings>): Promise<AppSettings> {
  const current = await getSettings();
  const next: AppSettings = { ...current, ...partial, id: 'singleton' };
  await db.settings.put(next);
  return next;
}

export function getContainerType(box: Box): ContainerType {
  if (box.type === 'case' || box.type === 'loose' || box.type === 'box') {
    return box.type;
  }
  return 'box';
}

export async function getNextBoxId(type: ContainerType = 'box'): Promise<string> {
  const prefix = CONTAINER_TYPES[type].prefix;
  const regex = new RegExp(`^${prefix}-(\\d+)$`, 'i');
  const boxes = await db.boxes.toArray();
  let maxNum = 0;
  for (const box of boxes) {
    const match = regex.exec(box.id.trim());
    if (match) {
      const n = parseInt(match[1], 10);
      if (n > maxNum) maxNum = n;
    }
  }
  return `${prefix}-${String(maxNum + 1).padStart(3, '0')}`;
}

export async function createBox(
  data: Omit<Box, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }
): Promise<Box> {
  const now = new Date().toISOString();
  const type: ContainerType = data.type || 'box';
  const id = data.id?.trim().toUpperCase() || (await getNextBoxId(type));
  const box: Box = {
    id,
    type,
    name: data.name.trim(),
    location: data.location.trim(),
    category: data.category || 'Otros',
    color: data.color || '#f59e0b',
    coverPhotoId: data.coverPhotoId,
    notes: data.notes.trim(),
    status: data.status || 'stored',
    loan: data.loan,
    createdAt: now,
    updatedAt: now,
  };
  await db.boxes.put(box);
  return box;
}

export async function updateBox(id: string, changes: Partial<Omit<Box, 'id'>>): Promise<void> {
  await db.boxes.update(id, {
    ...changes,
    updatedAt: new Date().toISOString(),
  });
}

export async function deleteBox(id: string): Promise<void> {
  await db.transaction('rw', [db.boxes, db.items, db.photos], async () => {
    const items = await db.items.where('boxId').equals(id).toArray();
    const itemIds = items.map((i) => i.id);
    if (itemIds.length > 0) {
      await db.photos.where('entityId').anyOf(itemIds).delete();
      await db.items.where('boxId').equals(id).delete();
    }
    await db.photos.where('entityId').equals(id).delete();
    await db.boxes.delete(id);
  });
}

export async function createItem(
  data: Omit<Item, 'id' | 'moveHistory' | 'createdAt' | 'updatedAt' | 'status'> & {
    status?: 'in_box' | 'loaned';
    loan?: LoanInfo;
  }
): Promise<Item> {
  const now = new Date().toISOString();
  const item: Item = {
    id: generateId(),
    boxId: data.boxId,
    name: data.name.trim(),
    quantity: Math.max(1, Math.floor(data.quantity || 1)),
    description: data.description.trim(),
    tags: data.tags.map((t) => t.trim()).filter(Boolean),
    status: data.status || 'in_box',
    loan: data.loan,
    moveHistory: [],
    createdAt: now,
    updatedAt: now,
  };
  await db.transaction('rw', [db.items, db.boxes], async () => {
    await db.items.add(item);
    await db.boxes.update(data.boxId, { updatedAt: now });
  });
  return item;
}

export async function updateItem(id: string, changes: Partial<Omit<Item, 'id'>>): Promise<void> {
  const now = new Date().toISOString();
  const existing = await db.items.get(id);
  if (!existing) return;
  await db.transaction('rw', [db.items, db.boxes], async () => {
    await db.items.update(id, { ...changes, updatedAt: now });
    await db.boxes.update(existing.boxId, { updatedAt: now });
  });
}

export async function deleteItem(id: string): Promise<void> {
  const existing = await db.items.get(id);
  if (!existing) return;
  const now = new Date().toISOString();
  await db.transaction('rw', [db.items, db.photos, db.boxes], async () => {
    await db.photos.where('entityId').equals(id).delete();
    await db.items.delete(id);
    await db.boxes.update(existing.boxId, { updatedAt: now });
  });
}

export async function addPhoto(
  entityType: 'box' | 'item',
  entityId: string,
  dataUrl: string
): Promise<Photo> {
  const now = new Date().toISOString();
  const photo: Photo = {
    id: generateId(),
    entityType,
    entityId,
    dataUrl,
    createdAt: now,
    updatedAt: now,
  };
  await db.transaction('rw', [db.photos, db.boxes, db.items], async () => {
    await db.photos.add(photo);
    if (entityType === 'box') {
      const box = await db.boxes.get(entityId);
      if (box) {
        await db.boxes.update(entityId, {
          coverPhotoId: box.coverPhotoId || photo.id,
          updatedAt: now,
        });
      }
    } else {
      await db.items.update(entityId, { updatedAt: now });
    }
  });
  return photo;
}

export async function deletePhoto(photoId: string): Promise<void> {
  const photo = await db.photos.get(photoId);
  if (!photo) return;
  const now = new Date().toISOString();
  await db.transaction('rw', [db.photos, db.boxes, db.items], async () => {
    await db.photos.delete(photoId);
    if (photo.entityType === 'box') {
      const box = await db.boxes.get(photo.entityId);
      if (box && box.coverPhotoId === photoId) {
        const remaining = await db.photos
          .where('entityId')
          .equals(photo.entityId)
          .first();
        await db.boxes.update(photo.entityId, {
          coverPhotoId: remaining?.id,
          updatedAt: now,
        });
      }
    } else {
      await db.items.update(photo.entityId, { updatedAt: now });
    }
  });
}

/**
 * Mueve un artículo (total o parcialmente) a otra caja.
 * Si qty < item.quantity, resta en origen y suma/crea en destino.
 * Conserva el estado 'loaned' y datos del préstamo si los tenía.
 */
export async function moveItemUnits(
  itemId: string,
  toBoxId: string,
  qtyToMove: number
): Promise<void> {
  const item = await db.items.get(itemId);
  if (!item || item.boxId === toBoxId) return;
  const qty = Math.max(1, Math.min(item.quantity, Math.floor(qtyToMove)));
  const now = new Date().toISOString();
  const fromBoxId = item.boxId;

  const moveRecord = {
    fromBoxId,
    toBoxId,
    qty,
    movedAt: now,
  };

  await db.transaction('rw', [db.items, db.boxes, db.photos], async () => {
    if (qty >= item.quantity) {
      // Full move: preserve status & loan intact
      await db.items.update(itemId, {
        boxId: toBoxId,
        moveHistory: [...(item.moveHistory || []), moveRecord],
        updatedAt: now,
      });
    } else {
      // Partial move: subtract from source, merge or create in target
      await db.items.update(itemId, {
        quantity: item.quantity - qty,
        moveHistory: [...(item.moveHistory || []), moveRecord],
        updatedAt: now,
      });

      const targetItems = await db.items.where('boxId').equals(toBoxId).toArray();
      const matching = targetItems.find(
        (t) =>
          normalizeText(t.name) === normalizeText(item.name) &&
          t.status === item.status &&
          t.status === 'in_box'
      );

      if (matching) {
        await db.items.update(matching.id, {
          quantity: matching.quantity + qty,
          moveHistory: [...(matching.moveHistory || []), moveRecord],
          updatedAt: now,
        });
      } else {
        const newItem: Item = {
          ...item,
          id: generateId(),
          boxId: toBoxId,
          quantity: qty,
          moveHistory: [...(item.moveHistory || []), moveRecord],
          createdAt: now,
          updatedAt: now,
        };
        await db.items.add(newItem);
      }
    }

    await db.boxes.update(fromBoxId, { updatedAt: now });
    await db.boxes.update(toBoxId, { updatedAt: now });
  });
}

export async function batchMoveItems(itemIds: string[], toBoxId: string): Promise<number> {
  if (itemIds.length === 0) return 0;
  const now = new Date().toISOString();
  let movedCount = 0;

  await db.transaction('rw', [db.items, db.boxes], async () => {
    const affectedSourceBoxes = new Set<string>();
    for (const id of itemIds) {
      const item = await db.items.get(id);
      if (!item || item.boxId === toBoxId) continue;
      affectedSourceBoxes.add(item.boxId);
      await db.items.update(id, {
        boxId: toBoxId,
        moveHistory: [
          ...(item.moveHistory || []),
          { fromBoxId: item.boxId, toBoxId, qty: item.quantity, movedAt: now },
        ],
        updatedAt: now,
      });
      movedCount++;
    }
    for (const srcId of affectedSourceBoxes) {
      await db.boxes.update(srcId, { updatedAt: now });
    }
    if (movedCount > 0) {
      await db.boxes.update(toBoxId, { updatedAt: now });
    }
  });

  return movedCount;
}

export async function markItemLoaned(
  itemId: string,
  loan: Omit<LoanInfo, 'reminderIntervalDays'> & { reminderIntervalDays?: number }
): Promise<void> {
  const now = new Date().toISOString();
  const item = await db.items.get(itemId);
  if (!item) return;

  await db.transaction('rw', [db.items, db.boxes], async () => {
    await db.items.update(itemId, {
      status: 'loaned',
      loan: {
        borrower: loan.borrower.trim(),
        loanDate: loan.loanDate || now,
        expectedReturnDate: loan.expectedReturnDate || undefined,
        notes: loan.notes?.trim() || undefined,
        reminderEnabled: loan.reminderEnabled ?? true,
        reminderIntervalDays: loan.reminderIntervalDays ?? 7,
        lastRemindedAt: undefined,
      },
      updatedAt: now,
    });
    await db.boxes.update(item.boxId, { updatedAt: now });
  });
}

export async function markItemReturned(itemId: string): Promise<void> {
  const now = new Date().toISOString();
  const item = await db.items.get(itemId);
  if (!item) return;

  await db.transaction('rw', [db.items, db.boxes], async () => {
    await db.items.update(itemId, {
      status: 'in_box',
      loan: undefined,
      updatedAt: now,
    });
    await db.boxes.update(item.boxId, { updatedAt: now });
  });
}

export async function snoozeLoanReminder(itemId: string): Promise<void> {
  const item = await db.items.get(itemId);
  if (!item || !item.loan) return;
  const now = new Date().toISOString();
  await db.items.update(itemId, {
    loan: { ...item.loan, lastRemindedAt: now },
    updatedAt: now,
  });
}

export async function muteLoanReminder(itemId: string): Promise<void> {
  const item = await db.items.get(itemId);
  if (!item || !item.loan) return;
  const now = new Date().toISOString();
  await db.items.update(itemId, {
    loan: { ...item.loan, reminderEnabled: false },
    updatedAt: now,
  });
}

export async function markBoxLoaned(
  boxId: string,
  loan: Omit<LoanInfo, 'reminderIntervalDays'> & { reminderIntervalDays?: number }
): Promise<void> {
  const now = new Date().toISOString();
  const box = await db.boxes.get(boxId);
  if (!box) return;

  await db.boxes.update(boxId, {
    status: 'loaned',
    loan: {
      borrower: loan.borrower.trim(),
      loanDate: loan.loanDate || now,
      expectedReturnDate: loan.expectedReturnDate || undefined,
      notes: loan.notes?.trim() || undefined,
      reminderEnabled: loan.reminderEnabled ?? true,
      reminderIntervalDays: loan.reminderIntervalDays ?? 7,
      lastRemindedAt: undefined,
    },
    updatedAt: now,
  });
}

export async function markBoxReturned(boxId: string): Promise<void> {
  const now = new Date().toISOString();
  const box = await db.boxes.get(boxId);
  if (!box) return;

  await db.boxes.update(boxId, {
    status: 'stored',
    loan: undefined,
    updatedAt: now,
  });
}

export async function snoozeBoxLoanReminder(boxId: string): Promise<void> {
  const box = await db.boxes.get(boxId);
  if (!box || !box.loan) return;
  const now = new Date().toISOString();
  await db.boxes.update(boxId, {
    loan: { ...box.loan, lastRemindedAt: now },
    updatedAt: now,
  });
}

export async function muteBoxLoanReminder(boxId: string): Promise<void> {
  const box = await db.boxes.get(boxId);
  if (!box || !box.loan) return;
  const now = new Date().toISOString();
  await db.boxes.update(boxId, {
    loan: { ...box.loan, reminderEnabled: false },
    updatedAt: now,
  });
}

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export function getLoanDaysElapsed(loan: LoanInfo): number {
  const start = new Date(loan.loanDate).getTime();
  if (Number.isNaN(start)) return 0;
  return Math.max(0, Math.floor((Date.now() - start) / MS_PER_DAY));
}

function isLoanDue(loan?: LoanInfo): boolean {
  if (!loan || !loan.reminderEnabled) return false;
  const intervalDays = loan.reminderIntervalDays || 7;
  const referenceIso = loan.lastRemindedAt || loan.loanDate;
  const refTime = new Date(referenceIso).getTime();
  if (Number.isNaN(refTime)) return false;
  return Date.now() - refTime >= intervalDays * MS_PER_DAY;
}

export function isLoanReminderDue(item: Item): boolean {
  if (item.status !== 'loaned') return false;
  return isLoanDue(item.loan);
}

export function isBoxLoanReminderDue(box: Box): boolean {
  if (box.status !== 'loaned') return false;
  return isLoanDue(box.loan);
}
