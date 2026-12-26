export interface MoveRecord {
  fromBoxId: string;
  toBoxId: string;
  qty: number;
  movedAt: string;
}

export interface LoanInfo {
  borrower: string;
  loanDate: string; // ISO string
  expectedReturnDate?: string; // YYYY-MM-DD
  notes?: string;
  reminderEnabled: boolean;
  reminderIntervalDays: number; // default 7
  lastRemindedAt?: string; // ISO string
}

export type ContainerType = 'box' | 'case' | 'loose';

export interface ContainerTypeMeta {
  key: ContainerType;
  label: string;
  plural: string;
  shortLabel: string;
  prefix: string;
  newTitle: string;
  namePlaceholder: string;
  locationPlaceholder: string;
}

export const CONTAINER_TYPES: Record<ContainerType, ContainerTypeMeta> = {
  box: {
    key: 'box',
    label: 'Caja',
    plural: 'Cajas',
    shortLabel: 'Caja',
    prefix: 'BOX',
    newTitle: 'Nueva Caja',
    namePlaceholder: 'Ej. Herramientas eléctricas',
    locationPlaceholder: 'Ej. Estantería A · Balda 2',
  },
  case: {
    key: 'case',
    label: 'Maletín',
    plural: 'Maletines',
    shortLabel: 'Maletín',
    prefix: 'MAL',
    newTitle: 'Nuevo Maletín',
    namePlaceholder: 'Ej. Maletín taladro Bosch',
    locationPlaceholder: 'Ej. Estantería B · Balda 1',
  },
  loose: {
    key: 'loose',
    label: 'Objeto suelto',
    plural: 'Objetos sueltos',
    shortLabel: 'Suelto',
    prefix: 'OBJ',
    newTitle: 'Nuevo Objeto suelto',
    namePlaceholder: 'Ej. Escalera aluminio / Sierra ingletadora',
    locationPlaceholder: 'Ej. Pared izquierda · Suelo / Balda 3',
  },
};

export interface Box {
  id: string; // e.g. BOX-001, MAL-001, OBJ-001
  type?: ContainerType; // retrocompatible: undefined -> 'box'
  name: string;
  location: string;
  category: string;
  color: string; // hex or preset key
  coverPhotoId?: string;
  notes: string;
  status?: 'stored' | 'loaned'; // retrocompatible: undefined -> 'stored'
  loan?: LoanInfo;
  createdAt: string;
  updatedAt: string;
}

export interface Item {
  id: string;
  boxId: string;
  name: string;
  quantity: number;
  description: string;
  tags: string[];
  status: 'in_box' | 'loaned';
  loan?: LoanInfo;
  moveHistory: MoveRecord[];
  createdAt: string;
  updatedAt: string;
}

export interface Photo {
  id: string;
  entityType: 'box' | 'item';
  entityId: string;
  dataUrl: string;
  createdAt: string;
  updatedAt: string;
}

export interface AppSettings {
  id: 'singleton';
  theme: 'dark' | 'light';
  appsScriptUrl: string;
  appsScriptToken: string;
  googleClientId?: string;
  lastDriveSyncAt?: string;
  lastDriveBackupAt?: string;
  weeklyReviewDay: number; // 0 = Domingo, 1 = Lunes, ..., 6 = Sábado
  onboardingCompleted: boolean;
}

export interface BackupPayload {
  schemaVersion: number;
  app: 'TrasteroQR';
  exportedAt: string;
  boxes: Box[];
  items: Item[];
  photos: Photo[];
  settings?: Partial<Pick<AppSettings, 'weeklyReviewDay' | 'theme'>>;
}

export interface BackupSummary {
  exportedAt: string;
  boxesCount: number;
  itemsCount: number;
  activeLoansCount: number;
  photosCount: number;
}

export type TabKey = 'home' | 'boxes' | 'scan' | 'loans' | 'settings';

export const BOX_COLORS = [
  { key: 'amber', label: 'Ámbar', hex: '#f59e0b' },
  { key: 'sky', label: 'Azul', hex: '#0ea5e9' },
  { key: 'emerald', label: 'Verde', hex: '#10b981' },
  { key: 'rose', label: 'Rojo', hex: '#f43f5e' },
  { key: 'violet', label: 'Violeta', hex: '#8b5cf6' },
  { key: 'orange', label: 'Naranja', hex: '#f97316' },
  { key: 'teal', label: 'Turquesa', hex: '#14b8a6' },
  { key: 'slate', label: 'Gris', hex: '#64748b' },
] as const;

export const BOX_CATEGORIES = [
  'Herramientas',
  'Navidad / Temporada',
  'Ropa',
  'Electrónica',
  'Deporte / Camping',
  'Libros / Documentos',
  'Hogar / Cocina',
  'Recuerdos',
  'Juguetes',
  'Otros',
] as const;

export const WEEKDAYS_ES = [
  'Domingo',
  'Lunes',
  'Martes',
  'Miércoles',
  'Jueves',
  'Viernes',
  'Sábado',
] as const;
