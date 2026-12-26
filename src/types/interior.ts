export type RoomType = 'Dapur' | 'Kamar Tidur' | 'Ruang Keluarga';

export type ProjectStatus = 'Draft' | 'Survei' | 'Penawaran' | 'Deal' | 'Batal';

export type HplCategory = 'Woodgrain' | 'Solid' | 'Marble' | 'Texture';

export interface RoomDimensions {
  length: number; // Panjang ruangan (cm)
  width: number;  // Lebar ruangan (cm)
  height: number; // Tinggi dinding (cm)
}

export interface HplItem {
  id: string;
  brand: string;
  code: string;
  name: string;
  category: string;
  price_per_meter: number;
  texture_url: string | null;
  created_at?: string;
}

export type ModuleType =
  | 'kabinet_bawah'
  | 'kabinet_gantung'
  | 'meja_island'
  | 'lemari_pakaian'
  | 'dipan_tidur'
  | 'backdrop_tv'
  | 'backdrop_tv_credenza'
  | 'meja_tv_panjang'
  | 'partisi_kisi'
  | 'rak_pajangan'
  | 'meja_kopi';

export interface DesignModule {
  id: string;
  type: ModuleType;
  label: string;
  variant?: string;
  length: number; // Panjang (cm) - dasar hitung meter lari
  width: number;  // Lebar / kedalaman (cm)
  height: number; // Tinggi (cm)
  x: number;      // Posisi X relatif pusat lantai (cm)
  y: number;      // Ketinggian alas bawah dari lantai (cm)
  z: number;      // Posisi Z relatif pusat lantai (cm)
  rotationY: number; // Rotasi horizontal dalam derajat (0 - 360)
  hplId: string;  // Referensi ID ke hpl_catalog
}

export type AccessoryKey =
  | 'slow_motion'
  | 'double_track'
  | 'led_strip'
  | 'granite_top';

export interface AccessorySelection {
  checked: boolean;
  qty: number;
}

export type AccessoriesState = Record<AccessoryKey, AccessorySelection>;

export interface ProjectRecord {
  id: string;
  customer_name: string;
  customer_phone: string;
  address: string;
  room_type: RoomType;
  room_dimensions: RoomDimensions;
  survey_photos: string[];
  design_data: DesignModule[];
  accessories: AccessoriesState;
  total_price: number;
  status: ProjectStatus;
  created_at: string;
}
