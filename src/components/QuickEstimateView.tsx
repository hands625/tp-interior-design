'use client';

import React, { useState } from 'react';
import { FileDown, Plus, Trash2, Zap } from 'lucide-react';
import { SurveyPhotoUploader } from '@/components/SurveyPhotoUploader';
import { ACCESSORY_CATALOG, formatRupiah } from '@/lib/catalog-presets';
import type { RabSummary } from '@/lib/rab';
import type {
  AccessoriesState,
  AccessoryKey,
  HplItem,
  QuickEstimateItem,
} from '@/types/interior';

interface QuickEstimateViewProps {
  projectId: string;
  surveyPhotos: string[];
  hplCatalog: HplItem[];
  accessories: AccessoriesState;
  rab: RabSummary;
  exportingPdf: boolean;
  onChangePhotos: (next: string[]) => void;
  onChangeQuickItems: (next: QuickEstimateItem[]) => void;
  onToggleAccessory: (key: AccessoryKey, checked: boolean) => void;
  onAccessoryQty: (key: AccessoryKey, qty: number) => void;
  onExportPdf: () => void;
}

export function QuickEstimateView({
  projectId,
  surveyPhotos,
  hplCatalog,
  accessories,
  rab,
  exportingPdf,
  onChangePhotos,
  onChangeQuickItems,
  onToggleAccessory,
  onAccessoryQty,
  onExportPdf,
}: QuickEstimateViewProps) {
  const quickItems = accessories.quick_items ?? [];
  const [itemName, setItemName] = useState('');
  const [itemLength, setItemLength] = useState(200);
  const [itemHplId, setItemHplId] = useState(hplCatalog[0]?.id ?? '');

  const handleAddRow = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = itemName.trim() || 'Pekerjaan Custom HPL';
    const next: QuickEstimateItem = {
      id: `quick-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: cleanName,
      lengthCm: Math.max(10, Math.round(Number(itemLength) || 100)),
      hplId: itemHplId || hplCatalog[0]?.id || '',
    };
    onChangeQuickItems([...quickItems, next]);
    setItemName('');
  };

  const handleUpdateRow = (
    id: string,
    patch: Partial<QuickEstimateItem>,
  ) => {
    onChangeQuickItems(
      quickItems.map((row) => (row.id === id ? { ...row, ...patch } : row)),
    );
  };

  const handleDeleteRow = (id: string) => {
    onChangeQuickItems(quickItems.filter((row) => row.id !== id));
  };

  return (
    <div className="h-full w-full overflow-y-auto rounded-2xl border border-slate-800 bg-slate-950 p-4 sm:p-5">
      <div className="mx-auto max-w-3xl space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400">
              <Zap className="h-5 w-5" />
            </span>
            <div>
              <h2 className="text-sm font-bold text-white sm:text-base">
                Mode Hitung Cepat (Tanpa Susun 3D)
              </h2>
              <p className="text-[11px] text-slate-400">
                Upload foto contoh dari konsumen, isi baris item &amp; meter lari, lalu langsung Export PDF.
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={exportingPdf}
            onClick={onExportPdf}
            className="flex min-h-[44px] items-center gap-2 rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 transition hover:bg-amber-400 disabled:opacity-50"
          >
            <FileDown className="h-4 w-4" />
            <span>{exportingPdf ? 'Membuat PDF...' : 'Export Penawaran PDF'}</span>
          </button>
        </div>

        {/* Step A: Upload Foto Referensi Konsumen */}
        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
          <h3 className="mb-2.5 text-xs font-bold tracking-wider text-amber-400 uppercase">
            1. Foto Contoh / Survei Konsumen (WebP &lt; 150 KB)
          </h3>
          <SurveyPhotoUploader
            photos={surveyPhotos}
            folder={projectId}
            onChange={onChangePhotos}
          />
        </div>

        {/* Step B: Tambah Item Pekerjaan Manual */}
        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
          <h3 className="mb-3 text-xs font-bold tracking-wider text-amber-400 uppercase">
            2. Item Pekerjaan Mebel HPL (Manual)
          </h3>

          <form
            onSubmit={handleAddRow}
            className="grid grid-cols-1 gap-2.5 sm:grid-cols-12"
          >
            <input
              type="text"
              value={itemName}
              onChange={(e) => setItemName(e.target.value)}
              placeholder="Nama item (misal: Kitchen Set Atas)"
              className="min-h-[44px] rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-amber-500 focus:outline-none sm:col-span-5"
            />
            <div className="flex items-center gap-1.5 sm:col-span-3">
              <input
                type="number"
                min={10}
                max={2000}
                value={itemLength}
                onChange={(e) => setItemLength(Number(e.target.value))}
                className="min-h-[44px] w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-amber-500 focus:outline-none"
              />
              <span className="text-xs font-medium text-slate-400">cm</span>
            </div>
            <select
              value={itemHplId}
              onChange={(e) => setItemHplId(e.target.value)}
              className="min-h-[44px] rounded-xl border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-white focus:border-amber-500 focus:outline-none sm:col-span-3"
            >
              {hplCatalog.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.code} - {h.name}
                </option>
              ))}
            </select>
            <button
              type="submit"
              className="flex min-h-[44px] items-center justify-center gap-1 rounded-xl bg-amber-500 px-3 py-2 text-xs font-bold text-slate-950 transition hover:bg-amber-400 sm:col-span-1"
              aria-label="Tambah baris pekerjaan"
            >
              <Plus className="h-4 w-4" />
            </button>
          </form>

          {/* Daftar Baris Hitung Cepat */}
          <div className="mt-3 space-y-2">
            {quickItems.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-800 p-3 text-center text-xs text-slate-400">
                Belum ada item manual. Isi form di atas lalu tekan tombol + untuk menambahkan.
              </p>
            ) : (
              quickItems.map((row) => {
                const hpl =
                  hplCatalog.find((h) => h.id === row.hplId) ?? hplCatalog[0];
                const sub = Math.round(
                  (row.lengthCm / 100) * Number(hpl?.price_per_meter ?? 0),
                );
                return (
                  <div
                    key={row.id}
                    className="grid grid-cols-1 items-center gap-2 rounded-xl border border-slate-800 bg-slate-950 p-2.5 sm:grid-cols-12"
                  >
                    <input
                      type="text"
                      value={row.name}
                      onChange={(e) =>
                        handleUpdateRow(row.id, { name: e.target.value })
                      }
                      className="rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-2 text-xs font-semibold text-white sm:col-span-4"
                    />
                    <div className="flex items-center gap-1.5 sm:col-span-2">
                      <input
                        type="number"
                        min={10}
                        max={2000}
                        value={row.lengthCm}
                        onChange={(e) =>
                          handleUpdateRow(row.id, {
                            lengthCm: Number(e.target.value),
                          })
                        }
                        className="w-full rounded-lg border border-slate-800 bg-slate-900 px-2 py-2 text-xs text-white"
                      />
                      <span className="text-[11px] text-slate-400">cm</span>
                    </div>
                    <select
                      value={row.hplId}
                      onChange={(e) =>
                        handleUpdateRow(row.id, { hplId: e.target.value })
                      }
                      className="rounded-lg border border-slate-800 bg-slate-900 px-2 py-2 text-xs text-slate-200 sm:col-span-3"
                    >
                      {hplCatalog.map((h) => (
                        <option key={h.id} value={h.id}>
                          {h.code} - {h.name}
                        </option>
                      ))}
                    </select>
                    <div className="flex items-center justify-between gap-2 sm:col-span-3 sm:justify-end">
                      <span className="text-xs font-bold text-amber-300">
                        {formatRupiah(sub)}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleDeleteRow(row.id)}
                        className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-2 text-rose-300 hover:bg-rose-500/20"
                        aria-label="Hapus item"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Step C: Aksesoris Tambahan */}
        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
          <h3 className="mb-2.5 text-xs font-bold tracking-wider text-amber-400 uppercase">
            3. Aksesoris Tambahan
          </h3>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {ACCESSORY_CATALOG.map((acc) => {
              const st = accessories[acc.key] ?? { checked: false, qty: 1 };
              return (
                <div
                  key={acc.key}
                  className={`flex items-center justify-between gap-2 rounded-xl border p-3 ${
                    st.checked
                      ? 'border-amber-500/40 bg-amber-500/10'
                      : 'border-slate-800 bg-slate-950'
                  }`}
                >
                  <label className="flex flex-1 cursor-pointer items-center gap-2.5">
                    <input
                      type="checkbox"
                      checked={st.checked}
                      onChange={(e) =>
                        onToggleAccessory(acc.key, e.target.checked)
                      }
                      className="h-5 w-5 rounded accent-amber-500"
                    />
                    <div>
                      <div className="text-xs font-semibold text-white">
                        {acc.label}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {formatRupiah(acc.price)} / {acc.unitLabel}
                      </div>
                    </div>
                  </label>
                  {st.checked ? (
                    <input
                      type="number"
                      min={1}
                      max={999}
                      value={st.qty}
                      onChange={(e) =>
                        onAccessoryQty(acc.key, Number(e.target.value))
                      }
                      className="w-16 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-center text-xs text-white"
                    />
                  ) : null}
                </div>
              );
            })}
          </div>
        </div>

        {/* Ringkasan Total */}
        <div className="rounded-2xl border border-amber-500/40 bg-slate-900 p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold tracking-wider text-slate-300 uppercase">
              Total Estimasi RAB ({rab.totalModulesMeters} m)
            </span>
            <span className="text-xl font-extrabold text-amber-400">
              {formatRupiah(rab.grandTotal)}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
