'use client';

import React, { useRef, useState } from 'react';
import {
  Edit3,
  ImagePlus,
  Loader2,
  Plus,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import { useToast } from '@/components/ToastProvider';
import { formatRupiah, getHplSwatchColor } from '@/lib/catalog-presets';
import { invalidateCachePrefix } from '@/lib/client-cache';
import { uploadCompressedHplTexture } from '@/lib/image-upload';
import type { HplItem } from '@/types/interior';

interface AdminHplClientProps {
  initialItems: HplItem[];
}

export function AdminHplClient({ initialItems }: AdminHplClientProps) {
  const { showToast, confirmDialog } = useToast();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [items, setItems] = useState<HplItem[]>(initialItems);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [brand, setBrand] = useState('Taco');
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Woodgrain');
  const [pricePerMeter, setPricePerMeter] = useState(2400000);
  const [textureUrl, setTextureUrl] = useState<string | null>(null);
  const [uploadingTex, setUploadingTex] = useState(false);
  const [saving, setSaving] = useState(false);

  const resetForm = () => {
    setEditingId(null);
    setBrand('Taco');
    setCode('');
    setName('');
    setCategory('Woodgrain');
    setPricePerMeter(2400000);
    setTextureUrl(null);
  };

  const startEdit = (item: HplItem) => {
    setEditingId(item.id);
    setBrand(item.brand || 'Taco');
    setCode(item.code);
    setName(item.name);
    setCategory(item.category || 'Woodgrain');
    setPricePerMeter(Number(item.price_per_meter) || 0);
    setTextureUrl(item.texture_url ?? null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleTextureSelected = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setUploadingTex(true);
    try {
      const result = await uploadCompressedHplTexture(files[0]);
      setTextureUrl(result.url);
      showToast(
        `Tekstur dikompresi WebP (${Math.round(result.sizeBytes / 1024)} KB) & siap disimpan.`,
        'success',
      );
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Gagal mengunggah tekstur HPL.',
        'error',
      );
    } finally {
      setUploadingTex(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim() || !name.trim()) {
      showToast('Kode dan nama motif wajib diisi.', 'error');
      return;
    }

    setSaving(true);
    try {
      const endpoint = editingId ? `/api/hpl/${editingId}` : '/api/hpl';
      const method = editingId ? 'PATCH' : 'POST';

      const res = await fetch(endpoint, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          brand: brand.trim(),
          code: code.trim().toUpperCase(),
          name: name.trim(),
          category: category.trim(),
          price_per_meter: pricePerMeter,
          texture_url: textureUrl,
        }),
      });

      const data = (await res.json()) as { item?: HplItem; error?: string };
      if (!res.ok || !data.item) {
        throw new Error(data.error || 'Gagal menyimpan motif HPL.');
      }

      if (editingId) {
        setItems((prev) =>
          prev.map((row) => (row.id === editingId ? data.item! : row)),
        );
        showToast('Motif HPL berhasil diperbarui.', 'success');
      } else {
        setItems((prev) => [...prev, data.item!]);
        showToast('Motif HPL baru ditambahkan.', 'success');
      }

      invalidateCachePrefix('hpl');
      resetForm();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Gagal menyimpan HPL.',
        'error',
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (item: HplItem) => {
    const ok = await confirmDialog({
      title: `Hapus Motif ${item.code}?`,
      description: `Motif "${item.name}" beserta file teksturnya akan dihapus dari katalog.`,
      confirmLabel: 'Hapus',
      danger: true,
    });
    if (!ok) return;

    try {
      const res = await fetch(`/api/hpl/${item.id}`, { method: 'DELETE' });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'Gagal menghapus motif.');
      }

      setItems((prev) => prev.filter((row) => row.id !== item.id));
      if (editingId === item.id) resetForm();
      invalidateCachePrefix('hpl');
      showToast('Motif HPL dihapus.', 'success');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Gagal menghapus motif.',
        'error',
      );
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
      <div>
        <h1 className="text-xl font-bold text-white sm:text-2xl">
          Admin Katalog &amp; Harga HPL
        </h1>
        <p className="text-xs text-slate-400 sm:text-sm">
          Kelola daftar merek, kode motif, harga per meter lari, serta tekstur WebP 512×512px untuk simulasi 3D.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Form Tambah / Edit */}
        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-2xl border border-slate-800 bg-slate-950/85 p-5 lg:col-span-5"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-white">
              {editingId ? 'Edit Motif HPL' : 'Tambah Motif HPL Baru'}
            </h2>
            {editingId ? (
              <button
                type="button"
                onClick={resetForm}
                className="flex items-center gap-1 text-xs text-slate-400 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
                <span>Batal Edit</span>
              </button>
            ) : null}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="text-xs text-slate-400">Merek</span>
              <input
                type="text"
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                placeholder="Taco / Carta"
                className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white focus:border-amber-500 focus:outline-none"
              />
            </label>
            <label className="block">
              <span className="text-xs text-slate-400">Kode Motif *</span>
              <input
                type="text"
                required
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="TH 122 JG"
                className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white uppercase focus:border-amber-500 focus:outline-none"
              />
            </label>
          </div>

          <label className="block">
            <span className="text-xs text-slate-400">Nama Motif *</span>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Natural Oak Wood"
              className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white focus:border-amber-500 focus:outline-none"
            />
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="text-xs text-slate-400">Kategori</span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white focus:border-amber-500 focus:outline-none"
              >
                <option value="Woodgrain">Woodgrain (Kayu)</option>
                <option value="Solid">Solid (Polos)</option>
                <option value="Marble">Marble (Marmer)</option>
                <option value="Texture">Texture (Tekstur)</option>
              </select>
            </label>

            <label className="block">
              <span className="text-xs text-slate-400">
                Harga / Meter (Rp) *
              </span>
              <input
                type="number"
                required
                min={0}
                step={50000}
                value={pricePerMeter}
                onChange={(e) => setPricePerMeter(Number(e.target.value))}
                className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white focus:border-amber-500 focus:outline-none"
              />
            </label>
          </div>

          {/* Upload Tekstur 512x512 WebP */}
          <div>
            <span className="text-xs text-slate-400">
              Gambar Tekstur 3D (WebP 512×512px)
            </span>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => handleTextureSelected(e.target.files)}
            />
            <div className="mt-1.5 flex items-center gap-3">
              <div
                className="h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-slate-700"
                style={{
                  backgroundColor: getHplSwatchColor({
                    code,
                    name,
                    category,
                  }),
                }}
              >
                {textureUrl ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={textureUrl}
                    alt="Preview tekstur"
                    className="h-full w-full object-cover"
                  />
                ) : null}
              </div>

              <div className="flex flex-1 flex-wrap gap-2">
                <button
                  type="button"
                  disabled={uploadingTex}
                  onClick={() => fileInputRef.current?.click()}
                  className="flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-medium text-slate-200 transition hover:bg-slate-700 disabled:opacity-50"
                >
                  {uploadingTex ? (
                    <Loader2 className="h-4 w-4 animate-spin text-amber-400" />
                  ) : (
                    <ImagePlus className="h-4 w-4 text-amber-400" />
                  )}
                  <span>{textureUrl ? 'Ganti Tekstur' : 'Upload Tekstur'}</span>
                </button>

                {textureUrl ? (
                  <button
                    type="button"
                    onClick={() => setTextureUrl(null)}
                    className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-2.5 py-2 text-xs text-rose-300 hover:bg-rose-500/20"
                  >
                    Hapus Gambar
                  </button>
                ) : null}
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={saving || uploadingTex}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-amber-400 disabled:opacity-50"
          >
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : editingId ? (
              <Save className="h-4 w-4" />
            ) : (
              <Plus className="h-4 w-4" />
            )}
            <span>
              {saving
                ? 'Menyimpan...'
                : editingId
                  ? 'Simpan Perubahan'
                  : 'Tambah ke Katalog'}
            </span>
          </button>
        </form>

        {/* Daftar Katalog */}
        <div className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-950/85 lg:col-span-7">
          <div className="border-b border-slate-800 px-4 py-3 text-xs font-bold tracking-wider text-slate-300 uppercase">
            Daftar Motif Aktif ({items.length})
          </div>
          <div className="overflow-x-auto">
            <table className="fluid-table w-full text-left">
              <thead className="bg-slate-900 text-slate-400">
                <tr>
                  <th>Tekstur &amp; Motif</th>
                  <th>Kategori</th>
                  <th className="text-right">Harga / m</th>
                  <th className="text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {items.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-900/60">
                    <td>
                      <div className="flex items-center gap-2.5">
                        <div
                          className="h-10 w-10 shrink-0 overflow-hidden rounded-lg border border-slate-700"
                          style={{ backgroundColor: getHplSwatchColor(item) }}
                        >
                          {item.texture_url ? (
                            /* eslint-disable-next-line @next/next/no-img-element */
                            <img
                              src={item.texture_url}
                              alt={item.name}
                              className="h-full w-full object-cover"
                            />
                          ) : null}
                        </div>
                        <div>
                          <div className="text-[11px] font-semibold text-amber-400">
                            {item.brand} • {item.code}
                          </div>
                          <div className="font-semibold text-white">
                            {item.name}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="text-slate-300">{item.category}</td>
                    <td className="text-right font-semibold whitespace-nowrap text-amber-300">
                      {formatRupiah(Number(item.price_per_meter) || 0)}
                    </td>
                    <td className="text-right">
                      <div className="inline-flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => startEdit(item)}
                          className="rounded-lg border border-slate-700 bg-slate-900 p-1.5 text-slate-300 transition hover:bg-slate-800 hover:text-white"
                          title="Edit motif"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(item)}
                          className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-1.5 text-rose-300 transition hover:bg-rose-500/20"
                          title="Hapus motif"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
