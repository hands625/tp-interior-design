'use client';

import imageCompression from 'browser-image-compression';

export interface UploadResult {
  url: string;
  path: string;
  sizeBytes: number;
}

async function compressAndUpload(
  file: File,
  options: {
    bucket: 'survey-photos' | 'hpl-textures';
    folder: string;
    maxWidthOrHeight: number;
    maxSizeMB: number;
    initialQuality: number;
  },
): Promise<UploadResult> {
  const compressed = await imageCompression(file, {
    maxSizeMB: options.maxSizeMB,
    maxWidthOrHeight: options.maxWidthOrHeight,
    useWebWorker: true,
    fileType: 'image/webp',
    initialQuality: options.initialQuality,
  });

  const webpFile = new File(
    [compressed],
    `${file.name.replace(/\.[^.]+$/, '') || 'image'}.webp`,
    { type: 'image/webp' },
  );

  const formData = new FormData();
  formData.append('file', webpFile);
  formData.append('bucket', options.bucket);
  formData.append('folder', options.folder);

  const res = await fetch('/api/upload', {
    method: 'POST',
    body: formData,
  });

  const data = (await res.json()) as UploadResult & { error?: string };
  if (!res.ok) {
    throw new Error(data.error || 'Gagal mengunggah gambar ke server.');
  }
  return data;
}

/**
 * Kompres foto survei di sisi klien menjadi WebP (max 1024px, kualitas 0.7, target <150KB)
 * sebelum dikirim ke Supabase Storage bucket `survey-photos`.
 */
export async function uploadCompressedSurveyPhoto(
  file: File,
  folder = 'survey',
): Promise<UploadResult> {
  return compressAndUpload(file, {
    bucket: 'survey-photos',
    folder,
    maxWidthOrHeight: 1024,
    maxSizeMB: 0.145,
    initialQuality: 0.7,
  });
}

/**
 * Kompres tekstur HPL di sisi klien menjadi WebP (512x512px)
 * sebelum dikirim ke Supabase Storage bucket `hpl-textures`.
 */
export async function uploadCompressedHplTexture(
  file: File,
): Promise<UploadResult> {
  return compressAndUpload(file, {
    bucket: 'hpl-textures',
    folder: 'textures',
    maxWidthOrHeight: 512,
    maxSizeMB: 0.25,
    initialQuality: 0.82,
  });
}

/**
 * Kompres gambar sketsa tangan ke format WebP (< 100 KB)
 * sebelum dikirim ke Supabase Storage bucket `survey-photos`.
 */
export async function uploadCompressedSketchImage(
  blob: Blob,
  folder = 'sketch',
): Promise<UploadResult> {
  const file = new File([blob], `sketsa-${Date.now()}.png`, {
    type: 'image/png',
  });
  return compressAndUpload(file, {
    bucket: 'survey-photos',
    folder,
    maxWidthOrHeight: 1024,
    maxSizeMB: 0.095,
    initialQuality: 0.72,
  });
}
