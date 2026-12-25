'use client';

import React, { useRef, useState } from 'react';
import { Camera, ImagePlus, Loader2, Trash2 } from 'lucide-react';
import { uploadCompressedSurveyPhoto } from '@/lib/image-upload';
import { useToast } from '@/components/ToastProvider';

interface SurveyPhotoUploaderProps {
  photos: string[];
  folder: string;
  onChange: (nextPhotos: string[]) => void;
}

export function SurveyPhotoUploader({
  photos,
  folder,
  onChange,
}: SurveyPhotoUploaderProps) {
  const { showToast, confirmDialog } = useToast();
  const [uploading, setUploading] = useState(false);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);

  const handleFilesSelected = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setUploading(true);
    try {
      const uploadedUrls: string[] = [];
      let lastKb = 0;

      for (const file of Array.from(fileList)) {
        const result = await uploadCompressedSurveyPhoto(file, folder);
        uploadedUrls.push(result.url);
        lastKb = Math.max(1, Math.round(result.sizeBytes / 1024));
      }

      onChange([...photos, ...uploadedUrls]);
      showToast(
        `${uploadedUrls.length} foto berhasil dikompresi WebP (~${lastKb} KB) & diunggah.`,
        'success',
      );
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Gagal mengunggah foto survei.',
        'error',
      );
    } finally {
      setUploading(false);
      if (cameraInputRef.current) cameraInputRef.current.value = '';
      if (galleryInputRef.current) galleryInputRef.current.value = '';
    }
  };

  const handleRemovePhoto = async (urlToRemove: string) => {
    const ok = await confirmDialog({
      title: 'Hapus Foto Survei?',
      description:
        'Foto ini akan dihapus permanen dari penyimpanan Supabase Storage.',
      confirmLabel: 'Hapus Foto',
      danger: true,
    });
    if (!ok) return;

    try {
      await fetch('/api/upload', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: urlToRemove, bucket: 'survey-photos' }),
      });
    } catch {
      // Tetap keluarkan dari array tampilan
    }
    onChange(photos.filter((u) => u !== urlToRemove));
    showToast('Foto survei dihapus.', 'info');
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <input
          ref={cameraInputRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => handleFilesSelected(e.target.files)}
        />
        <input
          ref={galleryInputRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(e) => handleFilesSelected(e.target.files)}
        />

        <button
          type="button"
          disabled={uploading}
          onClick={() => cameraInputRef.current?.click()}
          className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-amber-500 px-3.5 py-2.5 text-xs font-semibold text-slate-950 transition hover:bg-amber-400 disabled:opacity-50 sm:flex-none"
        >
          {uploading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Camera className="h-4 w-4" />
          )}
          <span>Ambil Foto Kamera</span>
        </button>

        <button
          type="button"
          disabled={uploading}
          onClick={() => galleryInputRef.current?.click()}
          className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-2.5 text-xs font-medium text-slate-200 transition hover:bg-slate-700 disabled:opacity-50 sm:flex-none"
        >
          <ImagePlus className="h-4 w-4 text-amber-400" />
          <span>Pilih dari Galeri</span>
        </button>
      </div>

      <p className="text-[11px] text-slate-400">
        Otomatis dikompresi di HP menjadi WebP (maks. 1024px, &lt;150 KB) sebelum masuk Storage.
      </p>

      {photos.length > 0 ? (
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          {photos.map((url, idx) => (
            <div
              key={`${url}-${idx}`}
              className="group relative overflow-hidden rounded-xl border border-slate-700 bg-slate-950"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={url}
                alt={`Foto survei ${idx + 1}`}
                crossOrigin="anonymous"
                className="h-28 w-full object-cover"
              />
              <button
                type="button"
                onClick={() => handleRemovePhoto(url)}
                className="absolute top-1.5 right-1.5 flex h-7 w-7 items-center justify-center rounded-lg bg-slate-950/80 text-rose-300 transition hover:bg-rose-600 hover:text-white"
                aria-label="Hapus foto"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-slate-700 bg-slate-900/40 p-4 text-center text-xs text-slate-400">
          Belum ada foto survei terunggah.
        </div>
      )}
    </div>
  );
}
