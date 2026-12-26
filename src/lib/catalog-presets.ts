import type {
  AccessoriesState,
  AccessoryKey,
  HplItem,
  ModuleType,
  ProjectStatus,
  RoomType,
} from '@/types/interior';

export const ROOM_TYPES: RoomType[] = [
  'Dapur',
  'Kamar Tidur',
  'Ruang Keluarga',
  'Kantor & Komersial',
];

export type PresetCategory = RoomType | 'Custom Bebas';

export const PRESET_CATEGORIES: Array<{ id: PresetCategory; label: string }> = [
  { id: 'Dapur', label: 'Dapur' },
  { id: 'Kamar Tidur', label: 'Kamar Tidur' },
  { id: 'Ruang Keluarga', label: 'Ruang Keluarga' },
  { id: 'Kantor & Komersial', label: 'Kantor & Komersial' },
  { id: 'Custom Bebas', label: 'Custom Bebas' },
];

export interface ModulePreset {
  type: ModuleType;
  category: PresetCategory;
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
  // === KATEGORI DAPUR ===
  {
    type: 'kabinet_bawah',
    category: 'Dapur',
    label: 'Kabinet Bawah Standar',
    description: 'Unit dasar dapur + pintu & laci',
    defaultLength: 120,
    defaultWidth: 60,
    defaultHeight: 80,
    defaultElevation: 0,
    variants: [
      { name: 'Standar 1.2m', length: 120, width: 60, height: 80 },
      { name: 'Panjang 2m', length: 200, width: 60, height: 80 },
    ],
  },
  {
    type: 'kabinet_bawah_l',
    category: 'Dapur',
    label: 'Kabinet Bawah Sudut L',
    description: 'Unit pojok dapur bentuk huruf L',
    defaultLength: 100,
    defaultWidth: 100,
    defaultHeight: 80,
    defaultElevation: 0,
    variants: [
      { name: 'Sudut 100×100', length: 100, width: 100, height: 80 },
      { name: 'Sudut 120×120', length: 120, width: 120, height: 80 },
    ],
  },
  {
    type: 'kabinet_gantung',
    category: 'Dapur',
    label: 'Kabinet Gantung Atas',
    description: 'Kabinet dinding atas (melayang)',
    defaultLength: 120,
    defaultWidth: 35,
    defaultHeight: 75,
    defaultElevation: 150,
    variants: [
      { name: 'Standar 1.2m', length: 120, width: 35, height: 75 },
      { name: 'Full Plafon', length: 120, width: 35, height: 100 },
    ],
  },
  {
    type: 'kabinet_tinggi',
    category: 'Dapur',
    label: 'Kabinet Tinggi / Kulkas & Oven',
    description: 'Tower kabinet oven tanam & ruang kulkas',
    defaultLength: 70,
    defaultWidth: 60,
    defaultHeight: 220,
    defaultElevation: 0,
    variants: [
      { name: 'Oven Tower 70', length: 70, width: 60, height: 220 },
      { name: 'Kulkas Side 90', length: 90, width: 65, height: 220 },
    ],
  },
  {
    type: 'meja_island',
    category: 'Dapur',
    label: 'Meja Island / Mini Bar',
    description: 'Meja tengah dapur & mini bar',
    defaultLength: 150,
    defaultWidth: 65,
    defaultHeight: 85,
    defaultElevation: 0,
    variants: [
      { name: 'Standar 1.5m', length: 150, width: 65, height: 85 },
      { name: 'Lebar 1.8m', length: 180, width: 80, height: 90 },
    ],
  },

  // === KATEGORI KAMAR TIDUR ===
  {
    type: 'lemari_pakaian',
    category: 'Kamar Tidur',
    label: 'Lemari Pakaian 2/3 Pintu',
    description: 'Wardrobe HPL pintu swing / sliding',
    defaultLength: 120,
    defaultWidth: 60,
    defaultHeight: 200,
    defaultElevation: 0,
    variants: [
      { name: '2 Pintu (120)', length: 120, width: 60, height: 200 },
      { name: '3 Pintu (180)', length: 180, width: 60, height: 200 },
    ],
  },
  {
    type: 'lemari_full_plafon',
    category: 'Kamar Tidur',
    label: 'Lemari Full Plafon / Top Cabinet',
    description: 'Wardrobe tinggi penuh + kompartemen atas',
    defaultLength: 160,
    defaultWidth: 60,
    defaultHeight: 270,
    defaultElevation: 0,
    variants: [
      { name: 'Standar 1.6m', length: 160, width: 60, height: 270 },
      { name: 'Besar 2.2m', length: 220, width: 60, height: 270 },
    ],
  },
  {
    type: 'dipan_tidur',
    category: 'Kamar Tidur',
    label: 'Dipan Tempat Tidur + Headboard HPL',
    description: 'Rangka kasur & panel sandaran kepala HPL',
    defaultLength: 160,
    defaultWidth: 200,
    defaultHeight: 110,
    defaultElevation: 0,
    variants: [
      { name: 'Single (100)', length: 100, width: 200, height: 110 },
      { name: 'Queen (160)', length: 160, width: 200, height: 110 },
      { name: 'King (180)', length: 180, width: 200, height: 110 },
    ],
  },
  {
    type: 'meja_rias_gantung',
    category: 'Kamar Tidur',
    label: 'Meja Rias / Kerja Gantung + Cermin',
    description: 'Meja melayang dengan laci & panel cermin',
    defaultLength: 100,
    defaultWidth: 45,
    defaultHeight: 150,
    defaultElevation: 55,
    variants: [
      { name: 'Standar 1m', length: 100, width: 45, height: 150 },
      { name: 'Compact 80cm', length: 80, width: 40, height: 140 },
    ],
  },
  {
    type: 'nakas_samping',
    category: 'Kamar Tidur',
    label: 'Nakas Samping Dipan',
    description: 'Meja kecil samping tempat tidur 2 laci',
    defaultLength: 45,
    defaultWidth: 40,
    defaultHeight: 50,
    defaultElevation: 0,
    variants: [
      { name: 'Standar 45cm', length: 45, width: 40, height: 50 },
      { name: 'Lebar 60cm', length: 60, width: 42, height: 50 },
    ],
  },

  // === KATEGORI RUANG KELUARGA & WALL PANEL ===
  {
    type: 'wall_panel_kisi',
    category: 'Ruang Keluarga',
    label: 'Wall Panel Dinding Kisi-Kisi / Fluted',
    description: 'Panel kisi-kisi rapat menempel dinding (hitung m²)',
    defaultLength: 120,
    defaultWidth: 5,
    defaultHeight: 240,
    defaultElevation: 0,
    variants: [
      { name: 'Lebar 1.2m', length: 120, width: 5, height: 240 },
      { name: 'Lebar 2.4m', length: 240, width: 5, height: 240 },
    ],
  },
  {
    type: 'backdrop_tv_credenza',
    category: 'Ruang Keluarga',
    label: 'Backdrop TV Marmer/Kayu + Credenza',
    description: 'Panel dinding TV utama + kabinet laci bawah',
    defaultLength: 220,
    defaultWidth: 45,
    defaultHeight: 220,
    defaultElevation: 0,
    variants: [
      { name: 'Standar 2.2m', length: 220, width: 45, height: 220 },
      { name: 'Lebar 2.8m', length: 280, width: 45, height: 240 },
    ],
  },
  {
    type: 'partisi_kisi',
    category: 'Ruang Keluarga',
    label: 'Partisi Sekat Ruangan Kisi-Kisi Berongga',
    description: 'Sekat ruang modern bilah kayu berongga',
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
    label: 'Rak Pajangan / Lemari Hias',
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
    type: 'kabinet_bawah_tangga',
    category: 'Ruang Keluarga',
    label: 'Kabinet Bawah Tangga Bertingkat',
    description: 'Lemari penyimpanan berundak di bawah tangga',
    defaultLength: 200,
    defaultWidth: 60,
    defaultHeight: 180,
    defaultElevation: 0,
    variants: [
      { name: 'Standar 2m', length: 200, width: 60, height: 180 },
      { name: 'Panjang 2.8m', length: 280, width: 60, height: 210 },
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

  // === KATEGORI CUSTOM BEBAS (RAKIT SENDIRI) ===
  {
    type: 'custom_box',
    category: 'Custom Bebas',
    label: 'Box / Kabinet Custom Bebas',
    description: 'Kotak kabinet serbaguna bisa ditumpuk & diputar',
    defaultLength: 80,
    defaultWidth: 40,
    defaultHeight: 80,
    defaultElevation: 0,
    variants: [
      { name: 'Kubus 80×80', length: 80, width: 40, height: 80 },
      { name: 'Tumpuk Atas', length: 80, width: 40, height: 60 },
    ],
  },
  {
    type: 'custom_ambalan',
    category: 'Custom Bebas',
    label: 'Papan Ambalan / Rak Melayang',
    description: 'Papan rak dinding atur ketinggian Y sesuka hati',
    defaultLength: 100,
    defaultWidth: 25,
    defaultHeight: 4,
    defaultElevation: 140,
    variants: [
      { name: 'Panjang 1m', length: 100, width: 25, height: 4 },
      { name: 'Pendek 60cm', length: 60, width: 22, height: 4 },
    ],
  },
  {
    type: 'custom_tiang',
    category: 'Custom Bebas',
    label: 'Tiang / Pilar Kisi-Kisi Tunggal',
    description: 'Balok tiang vertikal untuk rakit sekat/aksen custom',
    defaultLength: 10,
    defaultWidth: 10,
    defaultHeight: 240,
    defaultElevation: 0,
    variants: [
      { name: 'Pilar 10×10', length: 10, width: 10, height: 240 },
      { name: 'Kisi 5×10', length: 5, width: 10, height: 240 },
    ],
  },

  // === KATEGORI KANTOR & KOMERSIAL ===
  {
    type: 'meja_resepsionis',
    category: 'Kantor & Komersial',
    label: 'Meja Resepsionis / Nurse Station',
    description: 'Konter lobi kantor / rumah sakit dengan panel depan HPL',
    defaultLength: 240,
    defaultWidth: 70,
    defaultHeight: 110,
    defaultElevation: 0,
    variants: [
      { name: 'Standar 2.4m', length: 240, width: 70, height: 110 },
      { name: 'Compact 1.8m', length: 180, width: 70, height: 110 },
    ],
  },
  {
    type: 'meja_kubikel',
    category: 'Kantor & Komersial',
    label: 'Meja Kerja Staff / Kubikel',
    description: 'Meja kerja kantor lengkap sekat pembatas depan/samping HPL',
    defaultLength: 140,
    defaultWidth: 60,
    defaultHeight: 75,
    defaultElevation: 0,
    variants: [
      { name: 'Staff 1.4m', length: 140, width: 60, height: 75 },
      { name: 'Compact 1.2m', length: 120, width: 60, height: 75 },
    ],
  },
  {
    type: 'lemari_arsip',
    category: 'Kantor & Komersial',
    label: 'Lemari Arsip / Kabinet Dokumen Tinggi',
    description: 'Kabinet tinggi multi-pintu untuk berkas kantor & rekam medis',
    defaultLength: 120,
    defaultWidth: 45,
    defaultHeight: 210,
    defaultElevation: 0,
    variants: [
      { name: 'Standar 1.2m', length: 120, width: 45, height: 210 },
      { name: 'Besar 1.8m', length: 180, width: 45, height: 210 },
    ],
  },
  {
    type: 'meja_meeting',
    category: 'Kantor & Komersial',
    label: 'Meja Meeting / Rapat Panjang',
    description: 'Meja rapat kapasitas besar finishing HPL',
    defaultLength: 240,
    defaultWidth: 110,
    defaultHeight: 75,
    defaultElevation: 0,
    variants: [
      { name: '8 Orang (2.4m)', length: 240, width: 110, height: 75 },
      { name: '12 Orang (3.2m)', length: 320, width: 120, height: 75 },
    ],
  },
  {
    type: 'rak_display',
    category: 'Kantor & Komersial',
    label: 'Rak Display / Etalase Apotek & Toko',
    description: 'Rak susun bertingkat terbuka untuk produk retail & apotek',
    defaultLength: 120,
    defaultWidth: 40,
    defaultHeight: 200,
    defaultElevation: 0,
    variants: [
      { name: 'Standar 1.2m', length: 120, width: 40, height: 200 },
      { name: 'Lebar 1.6m', length: 160, width: 40, height: 200 },
    ],
  },
  {
    type: 'etalase_konter_kaca',
    category: 'Kantor & Komersial',
    label: 'Etalase Konter Kaca (Konter HP / Toko)',
    description: 'Bodi kabinet/laci HPL bawah + kotak etalase kaca transparan atas',
    defaultLength: 150,
    defaultWidth: 55,
    defaultHeight: 100,
    defaultElevation: 0,
    variants: [
      { name: 'Standar 1.5m', length: 150, width: 55, height: 100 },
      { name: 'Compact 1.2m', length: 120, width: 55, height: 100 },
      { name: 'Panjang 2m', length: 200, width: 55, height: 100 },
    ],
  },
  {
    type: 'etalase_tinggi_kaca',
    category: 'Kantor & Komersial',
    label: 'Etalase Display Tinggi Kaca + HPL',
    description: 'Kabinet laci HPL bawah + lemari kaca 3 rak susun (Apotek/Butik)',
    defaultLength: 100,
    defaultWidth: 45,
    defaultHeight: 200,
    defaultElevation: 0,
    variants: [
      { name: 'Standar 1m', length: 100, width: 45, height: 200 },
      { name: 'Lebar 1.5m', length: 150, width: 45, height: 200 },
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
