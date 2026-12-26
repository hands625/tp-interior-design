import { constrainAndSnapModule } from '@/lib/spatial';
import type { DesignModule, ModuleType, RoomDimensions } from '@/types/interior';

const UNGROUPABLE_TYPES = new Set<ModuleType>([
  'backdrop_tv',
  'backdrop_tv_credenza',
  'kabinet_bawah',
  'kabinet_bawah_l',
  'meja_island',
  'meja_tv_panjang',
  'lemari_full_plafon',
  'dipan_tidur',
  'etalase_konter_kaca',
  'etalase_tinggi_kaca',
  'rak_pajangan',
  'meja_rias_gantung',
]);

export function canUngroupModule(type: ModuleType): boolean {
  return UNGROUPABLE_TYPES.has(type);
}

function makePartId(): string {
  return `mod-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

/**
 * Mengonversi offset lokal (dx, dz) dalam cm ke koordinat dunia ruangan
 * mengikuti sudut rotasi Y objek induk (dalam derajat).
 */
function rotateOffsetXZ(
  dx: number,
  dz: number,
  rotationYDeg: number,
): { rx: number; rz: number } {
  const rad = (rotationYDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  return {
    rx: dx * cos + dz * sin,
    rz: -dx * sin + dz * cos,
  };
}

/**
 * Memecah modul set gabungan menjadi beberapa objek DesignModule independen
 * pada posisi X, Y, Z & rotasi yang sama agar masing-masing bagian dapat
 * digeser, diubah ukurannya, dihapus, atau diganti motif HPL-nya terpisah.
 */
export function ungroupDesignModule(
  mod: DesignModule,
  room: RoomDimensions,
): DesignModule[] | null {
  if (!canUngroupModule(mod.type)) return null;

  const baseHplId = mod.hplId;
  const accentOrBaseHplId = mod.accentHplId || mod.hplId;
  const L = mod.length;
  const W = mod.width;
  const H = mod.height;

  const buildChild = (params: {
    type: ModuleType;
    label: string;
    length: number;
    width: number;
    height: number;
    dx?: number;
    dy?: number;
    dz?: number;
    rotationDelta?: number;
    hplId?: string;
    accentHplId?: string;
  }): DesignModule => {
    const { rx, rz } = rotateOffsetXZ(
      params.dx ?? 0,
      params.dz ?? 0,
      mod.rotationY,
    );
    return constrainAndSnapModule(
      {
        id: makePartId(),
        type: params.type,
        label: params.label,
        length: Math.max(2, Math.round(params.length)),
        width: Math.max(2, Math.round(params.width)),
        height: Math.max(2, Math.round(params.height)),
        x: mod.x + rx,
        y: mod.y + (params.dy ?? 0),
        z: mod.z + rz,
        rotationY: (mod.rotationY + (params.rotationDelta ?? 0)) % 360,
        hplId: params.hplId ?? baseHplId,
        accentHplId: params.accentHplId,
      },
      room,
      false,
    );
  };

  switch (mod.type) {
    case 'backdrop_tv':
    case 'backdrop_tv_credenza': {
      const credenzaH = Math.min(44, Math.max(20, Math.round(H * 0.22)));
      const ambalanL = Math.max(40, Math.round(L * 0.72));
      const ambalanY = Math.max(credenzaH + 20, Math.round(H * 0.82));
      return [
        buildChild({
          type: 'custom_box',
          label: 'Panel Dinding Belakang',
          length: L,
          width: 6,
          height: H,
          dz: -Math.round(W * 0.25),
          hplId: baseHplId,
        }),
        buildChild({
          type: 'custom_kabinet',
          label: 'Meja Credenza Bawah',
          length: L,
          width: W,
          height: credenzaH,
          dz: 5,
          hplId: accentOrBaseHplId,
          accentHplId: accentOrBaseHplId,
        }),
        buildChild({
          type: 'custom_ambalan',
          label: 'Ambalan Dinding',
          length: ambalanL,
          width: 22,
          height: 4,
          dy: ambalanY,
          dz: -Math.round(W * 0.25) + 12,
          hplId: accentOrBaseHplId,
        }),
      ];
    }

    case 'kabinet_bawah':
    case 'meja_island':
    case 'meja_tv_panjang': {
      const bodyLabel =
        mod.type === 'meja_island'
          ? 'Bodi Meja Island'
          : mod.type === 'meja_tv_panjang'
            ? 'Bodi Meja TV'
            : 'Kabinet Bawah';
      const bodyH = Math.max(20, H - 3);
      return [
        buildChild({
          type: 'custom_kabinet',
          label: bodyLabel,
          length: L,
          width: W,
          height: bodyH,
          hplId: baseHplId,
          accentHplId: mod.accentHplId,
        }),
        buildChild({
          type: 'custom_ambalan',
          label: 'Top Table',
          length: Math.min(room.length, L + 2),
          width: Math.min(room.width, W + 2),
          height: 3,
          dy: bodyH,
          hplId: accentOrBaseHplId,
        }),
      ];
    }

    case 'kabinet_bawah_l': {
      const armDepth = Math.min(60, Math.round(L * 0.55), Math.round(W * 0.55));
      const sideLen = Math.max(20, W - armDepth);
      const bodyH = Math.max(20, H - 3);
      return [
        buildChild({
          type: 'custom_kabinet',
          label: 'Kabinet Bawah Utama',
          length: L,
          width: armDepth,
          height: bodyH,
          dz: -Math.round(W / 2 - armDepth / 2),
          hplId: baseHplId,
          accentHplId: mod.accentHplId,
        }),
        buildChild({
          type: 'custom_ambalan',
          label: 'Top Table Utama',
          length: L,
          width: armDepth,
          height: 3,
          dy: bodyH,
          dz: -Math.round(W / 2 - armDepth / 2),
          hplId: accentOrBaseHplId,
        }),
        buildChild({
          type: 'custom_kabinet',
          label: 'Kabinet Bawah Samping',
          length: armDepth,
          width: sideLen,
          height: bodyH,
          dx: -Math.round(L / 2 - armDepth / 2),
          dz: Math.round(armDepth / 2),
          hplId: baseHplId,
          accentHplId: mod.accentHplId,
        }),
        buildChild({
          type: 'custom_ambalan',
          label: 'Top Table Samping',
          length: armDepth,
          width: sideLen,
          height: 3,
          dy: bodyH,
          dx: -Math.round(L / 2 - armDepth / 2),
          dz: Math.round(armDepth / 2),
          hplId: accentOrBaseHplId,
        }),
      ];
    }

    case 'lemari_full_plafon': {
      const mainH = Math.max(100, Math.round(H * 0.74));
      const topH = Math.max(20, H - mainH);
      return [
        buildChild({
          type: 'lemari_pakaian',
          label: 'Lemari Utama',
          length: L,
          width: W,
          height: mainH,
          hplId: baseHplId,
          accentHplId: mod.accentHplId,
        }),
        buildChild({
          type: 'custom_kabinet',
          label: 'Top Cabinet Atas',
          length: L,
          width: W,
          height: topH,
          dy: mainH,
          hplId: accentOrBaseHplId,
          accentHplId: accentOrBaseHplId,
        }),
      ];
    }

    case 'dipan_tidur': {
      const baseH = Math.max(25, Math.min(45, Math.round(H * 0.35)));
      return [
        buildChild({
          type: 'custom_box',
          label: 'Headboard HPL',
          length: L,
          width: 8,
          height: H,
          dz: -Math.round(W / 2 - 4),
          hplId: baseHplId,
        }),
        buildChild({
          type: 'custom_box',
          label: 'Rangka Dipan',
          length: L,
          width: Math.max(20, W - 8),
          height: baseH,
          dz: 4,
          hplId: accentOrBaseHplId,
        }),
      ];
    }

    case 'etalase_konter_kaca': {
      const baseH = Math.max(25, Math.round(H * 0.6));
      const glassH = Math.max(15, H - baseH);
      return [
        buildChild({
          type: 'custom_kabinet',
          label: 'Kabinet Bawah Etalase',
          length: L,
          width: W,
          height: baseH,
          hplId: baseHplId,
          accentHplId: mod.accentHplId,
        }),
        buildChild({
          type: 'custom_kaca',
          label: 'Kotak Display Kaca',
          length: L,
          width: W,
          height: glassH,
          dy: baseH,
          hplId: accentOrBaseHplId,
        }),
      ];
    }

    case 'etalase_tinggi_kaca': {
      const baseH = Math.max(30, Math.round(H * 0.35));
      const glassH = Math.max(40, H - baseH);
      return [
        buildChild({
          type: 'custom_kabinet',
          label: 'Kabinet Laci Bawah Etalase',
          length: L,
          width: W,
          height: baseH,
          hplId: baseHplId,
          accentHplId: mod.accentHplId,
        }),
        buildChild({
          type: 'custom_kaca',
          label: 'Lemari Kaca Display Atas',
          length: L,
          width: W,
          height: glassH,
          dy: baseH,
          hplId: accentOrBaseHplId,
        }),
      ];
    }

    case 'rak_pajangan': {
      const baseH = Math.max(30, Math.round(H * 0.32));
      const upperH = Math.max(40, H - baseH);
      return [
        buildChild({
          type: 'custom_kabinet',
          label: 'Kabinet Bawah Rak',
          length: L,
          width: W,
          height: baseH,
          hplId: baseHplId,
          accentHplId: mod.accentHplId,
        }),
        buildChild({
          type: 'rak_display',
          label: 'Rak Display Atas',
          length: L,
          width: W,
          height: upperH,
          dy: baseH,
          hplId: baseHplId,
          accentHplId: accentOrBaseHplId,
        }),
      ];
    }

    case 'meja_rias_gantung': {
      const deskH = 22;
      const mirrorH = Math.max(40, H - deskH - 4);
      return [
        buildChild({
          type: 'custom_kabinet',
          label: 'Meja Laci Rias',
          length: L,
          width: W,
          height: deskH,
          hplId: accentOrBaseHplId,
          accentHplId: accentOrBaseHplId,
        }),
        buildChild({
          type: 'custom_box',
          label: 'Panel Cermin Rias',
          length: L,
          width: 6,
          height: mirrorH,
          dy: deskH + 4,
          dz: -Math.round(W / 2 - 3),
          hplId: baseHplId,
        }),
      ];
    }

    default:
      return null;
  }
}
