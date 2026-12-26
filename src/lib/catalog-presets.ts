import type {
  AccessoriesState,
  AccessoryKey,
  HplItem,
  ModuleType,
  ProjectStatus,
  RoomType,
} from '@/types/interior';

export const ROOM_TYPES: RoomType[] = ['Dapur', 'Kamar Tidur', 'Ruang Keluarga'];

export interface ModulePreset {
  type: ModuleType;
  category: RoomType;
  label: string;
  description: string;
  defaultLength: number;
  defaultWidth: number;
  defaultHeight: number;
  defaultElevation: number;
  variants: Array<{
    name: string;
    length: number;
    width: number;
    height: number;
  }>;
}

export const MODULE_PRESETS: ModulePreset[] = [
  {
    type: 'kabinet_bawah',
    category: 'Dapur',
    label: 'Kabinet Bawah',
    description: 'Unit dasar dapur + pintu & laci',
    defaultLength: 200,
    defaultWidth: 60,
    defaultHeight: 85,
    defaultElevation: 0,
    variants: [
      { name: 'Standar 2m', length: 200, width: 60, height: 85 },
      { name: 'Panjang 3m', length: 300, width: 60, height: 85 },
    ],
  },
  {
    type: 'kabinet_gantung',
    category: 'Dapur',
    label: 'Kabinet Gantung Atas',
    description: 'Kabinet dinding atas (melayang)',
    defaultLength: 200,
    defaultWidth: 38,
    defaultHeight: 75,
    defaultElevation: 150,
    variants: [
      { name: 'Standar 2m', length: 200, width: 38, height: 75 },
      { name: 'Full Plafon', length: 200, width: 38, height: 100 },
    ],
  },
  {
    type: 'meja_island',
    category: 'Dapur',
    label: 'Meja Island',
    description: 'Meja tengah dapur multifungsi',
    defaultLength: 180,
    defaultWidth: 85,
    defaultHeight: 90,
    defaultElevation: 0,
    variants: [
      { name: 'Compact 1.5m', length: 150, width: 80, height: 90 },
      { name: 'Standar 1.8m', length: 180, width: 85, height: 90 },
    ],
  },
  {
    type: 'lemari_pakaian',
    category: 'Kamar Tidur',
    label: 'Lemari Pakaian',
    description: 'Wardrobe HPL 2 atau 3 pintu',
    defaultLength: 160,
    defaultWidth: 60,
    defaultHeight: 220,
    defaultElevation: 0,
    variants: [
      { name: '2 Pintu', length: 120, width: 60, height: 220 },
      { name: '3 Pintu', length: 180, width: 60, height: 220 },
    ],
  },
  {
    type: 'dipan_tidur',
    category: 'Kamar Tidur',
    label: 'Dipan / Tempat Tidur',
    description: 'Rangka tempat tidur + headboard',
    defaultLength: 200,
    defaultWidth: 160,
    defaultHeight: 45,
    defaultElevation: 0,
    variants: [
      { name: 'Single (100)', length: 200, width: 100, height: 45 },
      { name: 'Queen (160)', length: 200, width: 160, height: 45 },
      { name: 'King (180)', length: 200, width: 180, height: 45 },
    ],
  },
  {
    type: 'backdrop_tv',
    category: 'Kamar Tidur',
    label: 'Backdrop TV',
    description: 'Panel dinding TV & credenza',
    defaultLength: 220,
    defaultWidth: 40,
    defaultHeight: 200,
    defaultElevation: 0,
    variants: [
      { name: 'Standar 1.8m', length: 180, width: 40, height: 190 },
      { name: 'Besar 2.4m', length: 240, width: 45, height: 210 },
    ],
  },
  {
    type: 'backdrop_tv_credenza',
    category: 'Ruang Keluarga',
    label: 'Backdrop TV & Credenza',
    description: 'Panel dinding TV utama + kabinet bawah',
    defaultLength: 240,
    defaultWidth: 45,
    defaultHeight: 220,
    defaultElevation: 0,
    variants: [
      { name: 'Standar 2.4m', length: 240, width: 45, height: 220 },
      { name: 'Lebar 3m', length: 300, width: 45, height: 240 },
    ],
  },
  {
    type: 'meja_tv_panjang',
    category: 'Ruang Keluarga',
    label: 'Meja TV / Kabinet Bawah Panjang',
    description: 'Credenza TV rendah dengan laci penyimpanan',
    defaultLength: 200,
    defaultWidth: 45,
    defaultHeight: 50,
    defaultElevation: 0,
    variants: [
      { name: 'Standar 2m', length: 200, width: 45, height: 50 },
      { name: 'Compact 1.6m', length: 160, width: 45, height: 50 },
    ],
  },
  {
    type: 'partisi_kisi',
    category: 'Ruang Keluarga',
    label: 'Partisi / Sekat Ruangan Kisi-Kisi',
    description: 'Sekat ruang modern motif kisi-kisi HPL',
    defaultLength: 120,
    defaultWidth: 30,
    defaultHeight: 240,
    defaultElevation: 0,
    variants: [
      { name: 'Standar 1.2m', length: 120, width: 30, height: 240 },
      { name: 'Lebar 1.8m', length: 180, width: 30, height: 240 },
    ],
  },
  {
    type: 'rak_pajangan',
    category: 'Ruang Keluarga',
    label: 'Rak Pajangan / Lemari Hias Tinggi',
    description: 'Rak display dekorasi + kabinet bawah',
    defaultLength: 100,
    defaultWidth: 40,
    defaultHeight: 220,
    defaultElevation: 0,
    variants: [
      { name: 'Standar 1m', length: 100, width: 40, height: 220 },
      { name: 'Twin 1.6m', length: 160, width: 40, height: 220 },
    ],
  },
  {
    type: 'meja_kopi',
    category: 'Ruang Keluarga',
    label: 'Meja Kopi / Coffee Table',
    description: 'Meja tengah ruang keluarga finishing HPL',
    defaultLength: 100,
    defaultWidth: 60,
    defaultHeight: 42,
    defaultElevation: 0,
    variants: [
      { name: 'Standar 1m', length: 100, width: 60, height: 42 },
      { name: 'Besar 1.2m', length: 120, width: 70, height: 42 },
    ],
  },
];

export interface AccessoryCatalogItem {
  key: AccessoryKey;
  label: string;
  unitLabel: string;
  price: number;
}

export const ACCESSORY_CATALOG: AccessoryCatalogItem[] = [
  {
    key: 'slow_motion',
    label: 'Engsel Slow-Motion',
    unitLabel: 'set',
    price: 150000,
  },
  {
    key: 'double_track',
    label: 'Rel Laci Double Track',
    unitLabel: 'set',
    price: 120000,
  },
  {
    key: 'led_strip',
    label: 'Lampu LED Strip',
    unitLabel: 'meter',
    price: 250000,
  },
  {
    key: 'granite_top',
    label: 'Top Table Granit',
    unitLabel: 'meter',
    price: 1200000,
  },
];

export function createDefaultAccessoriesState(): AccessoriesState {
  return {
    slow_motion: { checked: false, qty: 1 },
    double_track: { checked: false, qty: 1 },
    led_strip: { checked: false, qty: 1 },
    granite_top: { checked: false, qty: 1 },
  };
}

export const PROJECT_STATUSES: ProjectStatus[] = [
  'Survei',
  'Penawaran',
  'Deal',
  'Batal',
  'Draft',
];

export const STATUS_BADGE_MAP: Record<
  ProjectStatus,
  { bg: string; text: string; border: string }
> = {
  Draft: {
    bg: 'bg-slate-500/15',
    text: 'text-slate-300',
    border: 'border-slate-500/30',
  },
  Survei: {
    bg: 'bg-sky-500/15',
    text: 'text-sky-300',
    border: 'border-sky-500/30',
  },
  Penawaran: {
    bg: 'bg-amber-500/15',
    text: 'text-amber-300',
    border: 'border-amber-500/30',
  },
  Deal: {
    bg: 'bg-emerald-500/15',
    text: 'text-emerald-300',
    border: 'border-emerald-500/30',
  },
  Batal: {
    bg: 'bg-rose-500/15',
    text: 'text-rose-300',
    border: 'border-rose-500/30',
  },
};

export function formatProjectCode(id: string, createdAt?: string): string {
  const date = createdAt ? new Date(createdAt) : new Date();
  const safeDate = Number.isNaN(date.getTime()) ? new Date() : date;
  const ym = `${safeDate.getFullYear()}${String(safeDate.getMonth() + 1).padStart(2, '0')}`;
  const shortId = (id || '000000').replace(/-/g, '').slice(0, 6).toUpperCase();
  return `TP-${ym}-${shortId}`;
}

export function getHplSwatchColor(hpl?: Pick<HplItem, 'name' | 'category' | 'code'>): string {
  if (!hpl) return '#B68656';
  const text = `${hpl.name} ${hpl.category} ${hpl.code}`.toLowerCase();
  if (text.includes('white') || text.includes('putih') || text.includes('ivory')) return '#EAE6DF';
  if (text.includes('carrara') || text.includes('marble')) return '#DCDFE4';
  if (text.includes('walnut') || text.includes('dark') || text.includes('espresso')) return '#5E3C24';
  if (text.includes('oak') || text.includes('teak') || text.includes('jati') || text.includes('wood')) return '#B98754';
  if (text.includes('black') || text.includes('nero') || text.includes('charcoal')) return '#2B323C';
  if (text.includes('grey') || text.includes('gray') || text.includes('slate')) return '#64748B';
  if (text.includes('cream') || text.includes('beige')) return '#D6C7B2';
  return '#A67B5B';
}

export function formatRupiah(value: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(Number.isFinite(value) ? value : 0);
}

export function normalizeWaNumber(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('0')) return '62' + digits.slice(1);
  if (digits.startsWith('8')) return '62' + digits;
  return digits;
}

export function formatDateIndo(iso: string): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(d);
}
