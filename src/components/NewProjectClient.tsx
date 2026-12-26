'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Loader2, Ruler, Save } from 'lucide-react';
import { SurveyPhotoUploader } from '@/components/SurveyPhotoUploader';
import { useToast } from '@/components/ToastProvider';
import { ROOM_TYPES } from '@/lib/catalog-presets';
import { invalidateCachePrefix } from '@/lib/client-cache';
import type { ProjectRecord, ProjectStatus, RoomType } from '@/types/interior';

export function NewProjectClient() {
  const router = useRouter();
  const { showToast } = useToast();

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [address, setAddress] = useState('');
  const [roomType, setRoomType] = useState<RoomType>('Dapur');
  const [status, setStatus] = useState<ProjectStatus>('Survei');
  const [lengthCm, setLengthCm] = useState(400);
  const [widthCm, setWidthCm] = useState(300);
  const [heightCm, setHeightCm] = useState(280);
  const [surveyPhotos, setSurveyPhotos] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerName.trim() || !customerPhone.trim()) {
      showToast('Nama pelanggan dan nomor WhatsApp wajib diisi.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/projects', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customer_name: customerName.trim(),
          customer_phone: customerPhone.trim(),
          address: address.trim(),
          room_type: roomType,
          status,
          room_dimensions: {
            length: lengthCm,
            width: widthCm,
            height: heightCm,
          },
          survey_photos: surveyPhotos,
        }),
      });

      const data = (await res.json()) as { item?: ProjectRecord; error?: string };
      if (!res.ok || !data.item) {
        throw new Error(data.error || 'Gagal menyimpan proyek survei.');
      }

      invalidateCachePrefix('projects');
      showToast('Proyek survei dibuat! Membuka Studio 3D...', 'success');
      router.push(`/projects/${data.item.id}`);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Gagal membuat proyek.',
        'error',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-6 sm:px-6">
      <div className="mb-5 flex items-center gap-3">
        <Link
          href="/"
          className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-700 bg-slate-950 text-slate-300 transition hover:bg-slate-800 hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" />
        </Link>
        <div>
          <h1 className="text-xl font-bold text-white">
            Buat Proyek Survei Baru
          </h1>
          <p className="text-xs text-slate-400">
            Isi data pelanggan, ukuran ruangan (cm), dan foto kondisi lapangan.
          </p>
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        className="space-y-6 rounded-2xl border border-slate-800 bg-slate-950/85 p-5 shadow-xl sm:p-6"
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <label className="block">
            <span className="text-xs font-medium text-slate-300">
              Nama Pelanggan *
            </span>
            <input
              type="text"
              required
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="Contoh: Ibu Rina"
              className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-amber-500 focus:outline-none"
            />
          </label>

          <label className="block">
            <span className="text-xs font-medium text-slate-300">
              Nomor WhatsApp *
            </span>
            <input
              type="tel"
              required
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
              placeholder="Contoh: 081234567890"
              className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-amber-500 focus:outline-none"
            />
          </label>
        </div>

        <label className="block">
          <span className="text-xs font-medium text-slate-300">
            Alamat Lokasi Survei
          </span>
          <textarea
            rows={2}
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="Alamat lengkap proyek..."
            className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-amber-500 focus:outline-none"
          />
        </label>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <span className="text-xs font-medium text-slate-300">
              Jenis Ruangan
            </span>
            <div className="mt-1.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {ROOM_TYPES.map((rt) => (
                <button
                  key={rt}
                  type="button"
                  onClick={() => setRoomType(rt)}
                  className={`rounded-xl border px-3 py-2.5 text-xs font-semibold transition ${
                    roomType === rt
                      ? 'border-amber-500 bg-amber-500/15 text-amber-300'
                      : 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  {rt}
                </button>
              ))}
            </div>
          </div>

          <label className="block">
            <span className="text-xs font-medium text-slate-300">
              Status Awal
            </span>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as ProjectStatus)}
              className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-sm text-white focus:border-amber-500 focus:outline-none"
            >
              <option value="Survei">Survei</option>
              <option value="Penawaran">Penawaran</option>
              <option value="Deal">Deal</option>
              <option value="Batal">Batal</option>
            </select>
          </label>
        </div>

        {/* Dimensi Ruangan */}
        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
          <div className="mb-3 flex items-center gap-2 text-xs font-bold tracking-wider text-amber-400 uppercase">
            <Ruler className="h-4 w-4" />
            <span>Dimensi Ruangan 3D (Sentimeter)</span>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <label className="block">
              <span className="text-[11px] text-slate-400">Panjang (cm)</span>
              <input
                type="number"
                min={100}
                max={2000}
                value={lengthCm}
                onChange={(e) => setLengthCm(Number(e.target.value))}
                className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-amber-500 focus:outline-none"
              />
            </label>
            <label className="block">
              <span className="text-[11px] text-slate-400">Lebar (cm)</span>
              <input
                type="number"
                min={100}
                max={2000}
                value={widthCm}
                onChange={(e) => setWidthCm(Number(e.target.value))}
                className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-amber-500 focus:outline-none"
              />
            </label>
            <label className="block">
              <span className="text-[11px] text-slate-400">
                Tinggi Dinding (cm)
              </span>
              <input
                type="number"
                min={180}
                max={600}
                value={heightCm}
                onChange={(e) => setHeightCm(Number(e.target.value))}
                className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-amber-500 focus:outline-none"
              />
            </label>
          </div>
        </div>

        {/* Upload Foto Survei */}
        <div>
          <h2 className="mb-2 text-xs font-bold tracking-wider text-slate-300 uppercase">
            Foto Survei Lokasi (Opsional)
          </h2>
          <SurveyPhotoUploader
            photos={surveyPhotos}
            folder="draft-survey"
            onChange={setSurveyPhotos}
          />
        </div>

        <div className="flex justify-end gap-3 border-t border-slate-800 pt-4">
          <Link
            href="/"
            className="rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-sm font-medium text-slate-300 transition hover:bg-slate-800"
          >
            Batal
          </Link>
          <button
            type="submit"
            disabled={submitting}
            className="flex items-center gap-2 rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-amber-400 disabled:opacity-50"
          >
            {submitting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            <span>{submitting ? 'Menyimpan...' : 'Lanjut ke Studio 3D'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
