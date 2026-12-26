import type { DesignModule, RoomDimensions } from '@/types/interior';

const WALL_SNAP_THRESHOLD_CM = 15;

export function clampNumber(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(Math.max(value, min), max);
}

/**
 * Menghitung ukuran efektif proyeksi modul pada sumbu X dan Z
 * setelah diputar sebesar rotationY (derajat).
 */
export function getRotatedFootprint(
  lengthCm: number,
  widthCm: number,
  rotationYDeg: number,
): { effLength: number; effWidth: number } {
  const rad = (rotationYDeg * Math.PI) / 180;
  const absCos = Math.abs(Math.cos(rad));
  const absSin = Math.abs(Math.sin(rad));
  return {
    effLength: lengthCm * absCos + widthCm * absSin,
    effWidth: lengthCm * absSin + widthCm * absCos,
  };
}

/**
 * Menerapkan batas ruangan dan snap-to-wall + snap-to-floor (semua satuan cm).
 * Koordinat X/Z berpusat di tengah lantai ruangan.
 * Sumbu Y adalah elevasi alas bawah modul dari lantai (0 = menempel lantai).
 */
export function constrainAndSnapModule(
  mod: DesignModule,
  room: RoomDimensions,
  enableWallSnap = true,
): DesignModule {
  const safeRoomLength = Math.max(100, Number(room.length) || 400);
  const safeRoomWidth = Math.max(100, Number(room.width) || 300);
  const safeRoomHeight = Math.max(180, Number(room.height) || 280);

  const length = clampNumber(Number(mod.length) || 100, 2, safeRoomLength);
  const width = clampNumber(Number(mod.width) || 50, 2, safeRoomWidth);
  const height = clampNumber(Number(mod.height) || 80, 2, safeRoomHeight);
  const rotationY = ((Number(mod.rotationY) || 0) % 360 + 360) % 360;

  const { effLength, effWidth } = getRotatedFootprint(length, width, rotationY);

  const halfRoomX = safeRoomLength / 2;
  const halfRoomZ = safeRoomWidth / 2;
  const minX = -halfRoomX + effLength / 2;
  const maxX = halfRoomX - effLength / 2;
  const minZ = -halfRoomZ + effWidth / 2;
  const maxZ = halfRoomZ - effWidth / 2;

  let x = clampNumber(Number(mod.x) || 0, Math.min(minX, 0), Math.max(maxX, 0));
  let z = clampNumber(Number(mod.z) || 0, Math.min(minZ, 0), Math.max(maxZ, 0));

  if (enableWallSnap) {
    if (Math.abs(x - minX) <= WALL_SNAP_THRESHOLD_CM) {
      x = minX;
    } else if (Math.abs(x - maxX) <= WALL_SNAP_THRESHOLD_CM) {
      x = maxX;
    }

    if (Math.abs(z - minZ) <= WALL_SNAP_THRESHOLD_CM) {
      z = minZ;
    } else if (Math.abs(z - maxZ) <= WALL_SNAP_THRESHOLD_CM) {
      z = maxZ;
    }
  }

  // Izinkan pengaturan ketinggian (Y) dari lantai (0) hingga batas plafon untuk semua modul
  // agar kabinet dapat ditumpuk maupun dipasang melayang dengan presisi
  const maxElevation = Math.max(0, safeRoomHeight - height);
  const rawY = Number.isFinite(Number(mod.y)) ? Number(mod.y) : 0;
  const y = clampNumber(rawY, 0, maxElevation);

  return {
    ...mod,
    length: Math.round(length),
    width: Math.round(width),
    height: Math.round(height),
    x: Math.round(x),
    y: Math.round(y),
    z: Math.round(z),
    rotationY: Math.round(rotationY),
  };
}
