'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ChevronLeft,
  ChevronRight,
  Copy,
  ExternalLink,
  FolderPlus,
  Loader2,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useToast } from '@/components/ToastProvider';
import {
  formatDateIndo,
  formatProjectCode,
  formatRupiah,
  PROJECT_STATUSES,
  STATUS_BADGE_MAP,
} from '@/lib/catalog-presets';
import {
  getCachedValue,
  invalidateCachePrefix,
  setCachedValue,
} from '@/lib/client-cache';
import type { ProjectRecord } from '@/types/interior';

interface ProjectsResponse {
  items: ProjectRecord[];
  total: number;
  limit: number;
  offset: number;
  metrics: {
    total: number;
    Draft: number;
    Survei: number;
    Penawaran: number;
    Deal: number;
    Batal: number;
    batalWithPhotos: number;
  };
}

const PAGE_LIMIT = 12;

export function DashboardClient() {
  const { showToast, confirmDialog } = useToast();
  const [searchInput, setSearchInput] = useState('');
  const [appliedQuery, setAppliedQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [offset, setOffset] = useState(0);
  const [loading, setLoading] = useState(true);
  const [cleaning, setCleaning] = useState(false);
  const [data, setData] = useState<ProjectsResponse>({
    items: [],
    total: 0,
    limit: PAGE_LIMIT,
    offset: 0,
    metrics: {
      total: 0,
      Draft: 0,
      Survei: 0,
      Penawaran: 0,
      Deal: 0,
      Batal: 0,
      batalWithPhotos: 0,
    },
  });

  const loadProjects = useCallback(
    async (bypassCache = false) => {
      const cacheKey = `projects:${appliedQuery}:${statusFilter}:${offset}`;
      if (!bypassCache) {
        const cached = getCachedValue<ProjectsResponse>(cacheKey);
        if (cached) {
          setData(cached);
          setLoading(false);
          return;
        }
      }

      setLoading(true);
      try {
        const params = new URLSearchParams({
          limit: String(PAGE_LIMIT),
          offset: String(offset),
        });
        if (appliedQuery) params.set('q', appliedQuery);
        if (statusFilter) params.set('status', statusFilter);

        const res = await fetch(`/api/projects?${params.toString()}`);
        const json = (await res.json()) as ProjectsResponse & { error?: string };
        if (!res.ok) {
          throw new Error(json.error || 'Gagal memuat proyek.');
        }

        setCachedValue(cacheKey, json);
        setData(json);
      } catch (err) {
        showToast(
          err instanceof Error ? err.message : 'Gagal memuat proyek.',
          'error',
        );
      } finally {
        setLoading(false);
      }
    },
    [appliedQuery, statusFilter, offset, showToast],
  );

  useEffect(() => {
    loadProjects(false);
  }, [loadProjects]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setOffset(0);
    setAppliedQuery(searchInput.trim());
  };

  const handleCleanupPhotos = async () => {
    const ok = await confirmDialog({
      title: 'Bersihkan Foto Proyek Batal/Lama?',
      description:
        'Aksi ini menghapus file foto di Storage milik proyek berstatus "Batal" (atau lebih lama dari 60 hari) untuk menghemat ruang penyimpanan. Data teks pelanggan & rincian RAB tetap aman.',
      confirmLabel: 'Bersihkan Foto Sekarang',
      danger: true,
    });
    if (!ok) return;

    setCleaning(true);
    try {
      const res = await fetch('/api/projects/cleanup-photos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'batal_and_old', olderThanDays: 60 }),
      });
      const json = (await res.json()) as {
        message?: string;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(json.error || 'Gagal membersihkan foto.');
      }

      invalidateCachePrefix('projects');
      await loadProjects(true);
      showToast(json.message || 'Pembersihan foto selesai.', 'success');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Gagal membersihkan foto.',
        'error',
      );
    } finally {
      setCleaning(false);
    }
  };

  const handleDeleteProject = async (proj: ProjectRecord) => {
    const ok = await confirmDialog({
      title: `Hapus Proyek ${proj.customer_name}?`,
      description:
        'Proyek beserta seluruh foto surveinya akan dihapus permanen.',
      confirmLabel: 'Hapus Permanen',
      danger: true,
    });
    if (!ok) return;

    try {
      const res = await fetch(`/api/projects/${proj.id}`, {
        method: 'DELETE',
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        throw new Error(json.error || 'Gagal menghapus proyek.');
      }

      invalidateCachePrefix('projects');
      await loadProjects(true);
      showToast('Proyek dihapus.', 'success');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Gagal menghapus proyek.',
        'error',
      );
    }
  };

  const handleCopyPreview = async (id: string) => {
    const url = `${window.location.origin}/preview/${id}`;
    await navigator.clipboard.writeText(url);
    showToast('Tautan preview klien disalin.', 'success');
  };

  const totalPages = Math.max(1, Math.ceil(data.total / PAGE_LIMIT));
  const currentPage = Math.floor(offset / PAGE_LIMIT) + 1;

  return (
    <div className="mx-auto max-w-7xl space-y-5 px-4 py-5 sm:px-6">
      {/* Header & Quick Actions */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-white sm:text-2xl">
            Daftar Proyek &amp; Survei
          </h1>
          <p className="text-xs text-slate-400 sm:text-sm">
            Kelola desain mebel HPL 3D, hitung RAB otomatis, dan bagikan preview ke WhatsApp klien.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={cleaning}
            onClick={handleCleanupPhotos}
            className="flex items-center gap-1.5 rounded-xl border border-rose-500/35 bg-rose-500/10 px-3.5 py-2.5 text-xs font-semibold text-rose-300 transition hover:bg-rose-500/20 disabled:opacity-50"
          >
            {cleaning ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4" />
            )}
            <span>Bersihkan Foto Proyek Batal/Lama</span>
          </button>

          <Link
            href="/projects/new"
            className="flex items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2.5 text-xs font-semibold text-slate-950 transition hover:bg-amber-400"
          >
            <FolderPlus className="h-4 w-4" />
            <span>Buat Survei Baru</span>
          </Link>
        </div>
      </div>

      {/* Grid Kartu Metrik 2-3 Kolom (Anti-Tumpuk Vertikal) */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-800 bg-slate-950/80 p-3.5">
          <div className="text-[11px] font-medium text-slate-400">
            Total Proyek
          </div>
          <div className="mt-1 text-2xl font-extrabold text-white">
            {data.metrics.total}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-800 bg-slate-950/80 p-3.5">
          <div className="text-[11px] font-medium text-amber-400">
            Dalam Penawaran
          </div>
          <div className="mt-1 text-2xl font-extrabold text-amber-300">
            {data.metrics.Penawaran + data.metrics.Survei}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-800 bg-slate-950/80 p-3.5">
          <div className="text-[11px] font-medium text-emerald-400">Deal</div>
          <div className="mt-1 text-2xl font-extrabold text-emerald-300">
            {data.metrics.Deal}
          </div>
        </div>
        <div className="rounded-2xl border border-slate-800 bg-slate-950/80 p-3.5">
          <div className="text-[11px] font-medium text-rose-400">
            Batal (Foto Aktif)
          </div>
          <div className="mt-1 text-2xl font-extrabold text-rose-300">
            {data.metrics.Batal}{' '}
            <span className="text-xs font-normal text-slate-400">
              ({data.metrics.batalWithPhotos} ada foto)
            </span>
          </div>
        </div>
      </div>

      {/* Filter & Pencarian Backend */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-800 bg-slate-950/75 p-3.5 sm:flex-row sm:items-center sm:justify-between">
        <form onSubmit={handleSearchSubmit} className="flex flex-1 gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Cari nama pelanggan, WA, atau alamat..."
              className="w-full rounded-xl border border-slate-700 bg-slate-900 py-2 pr-3 pl-9 text-sm text-white placeholder:text-slate-500 focus:border-amber-500 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-200 transition hover:bg-slate-700"
          >
            Cari
          </button>
        </form>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => {
              setOffset(0);
              setStatusFilter(e.target.value);
            }}
            className="rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-200 focus:border-amber-500 focus:outline-none"
          >
            <option value="">Semua Status</option>
            {PROJECT_STATUSES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => loadProjects(true)}
            className="flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-300 transition hover:bg-slate-800"
            title="Segarkan data dari server"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Daftar Proyek */}
      <div className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-950/75">
        {loading ? (
          <div className="flex items-center justify-center p-12 text-sm text-slate-400">
            <Loader2 className="mr-2 h-5 w-5 animate-spin text-amber-400" />
            Memuat daftar proyek...
          </div>
        ) : data.items.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-medium text-slate-300">
              Belum ada proyek yang cocok.
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Klik tombol &quot;Buat Survei Baru&quot; untuk mulai merancang ruangan pertama Anda.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="fluid-table w-full text-left">
              <thead className="border-b border-slate-800 bg-slate-900/90 text-slate-400">
                <tr>
                  <th>Kode &amp; Pelanggan</th>
                  <th>Ruangan</th>
                  <th>Status</th>
                  <th className="text-right">Estimasi RAB</th>
                  <th className="text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {data.items.map((proj) => {
                  const code = formatProjectCode(proj.id, proj.created_at);
                  const badge =
                    STATUS_BADGE_MAP[proj.status] ?? STATUS_BADGE_MAP.Survei;
                  const photoCount = Array.isArray(proj.survey_photos)
                    ? proj.survey_photos.length
                    : 0;

                  return (
                    <tr
                      key={proj.id}
                      className="transition hover:bg-slate-900/70"
                    >
                      <td>
                        <div className="font-mono text-[11px] font-semibold text-amber-400">
                          {code} • {formatDateIndo(proj.created_at)}
                        </div>
                        <Link
                          href={`/projects/${proj.id}`}
                          className="mt-0.5 block font-semibold text-white hover:text-amber-300"
                        >
                          {proj.customer_name}
                        </Link>
                        <div className="text-[11px] text-slate-400">
                          {proj.customer_phone} • {photoCount} foto survei
                        </div>
                      </td>
                      <td>
                        <div className="font-medium text-slate-200">
                          {proj.room_type}
                        </div>
                        <div className="text-[11px] text-slate-400">
                          {proj.room_dimensions?.length ?? 0} ×{' '}
                          {proj.room_dimensions?.width ?? 0} ×{' '}
                          {proj.room_dimensions?.height ?? 0} cm
                        </div>
                      </td>
                      <td>
                        <span
                          className={`inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${badge.bg} ${badge.text} ${badge.border}`}
                        >
                          {proj.status}
                        </span>
                      </td>
                      <td className="text-right font-bold whitespace-nowrap text-amber-300">
                        {formatRupiah(Number(proj.total_price) || 0)}
                      </td>
                      <td className="text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <Link
                            href={`/projects/${proj.id}`}
                            className="rounded-lg bg-amber-500 px-2.5 py-1.5 text-xs font-semibold text-slate-950 transition hover:bg-amber-400"
                          >
                            Buka 3D
                          </Link>
                          <button
                            type="button"
                            onClick={() => handleCopyPreview(proj.id)}
                            className="rounded-lg border border-slate-700 bg-slate-900 p-1.5 text-slate-300 transition hover:bg-slate-800 hover:text-white"
                            title="Salin link preview klien"
                          >
                            <Copy className="h-3.5 w-3.5" />
                          </button>
                          <Link
                            href={`/preview/${proj.id}`}
                            target="_blank"
                            className="rounded-lg border border-slate-700 bg-slate-900 p-1.5 text-slate-300 transition hover:bg-slate-800 hover:text-white"
                            title="Lihat preview klien"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                          </Link>
                          <button
                            type="button"
                            onClick={() => handleDeleteProject(proj)}
                            className="rounded-lg border border-rose-500/30 bg-rose-500/10 p-1.5 text-rose-300 transition hover:bg-rose-500/20"
                            title="Hapus proyek"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Footer */}
        {data.total > PAGE_LIMIT ? (
          <div className="flex items-center justify-between border-t border-slate-800 px-4 py-3 text-xs text-slate-400">
            <span>
              Halaman {currentPage} dari {totalPages} ({data.total} proyek)
            </span>
            <div className="flex gap-1.5">
              <button
                type="button"
                disabled={offset === 0}
                onClick={() => setOffset(Math.max(0, offset - PAGE_LIMIT))}
                className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-slate-200 transition hover:bg-slate-800 disabled:opacity-40"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                <span>Sebelumnya</span>
              </button>
              <button
                type="button"
                disabled={offset + PAGE_LIMIT >= data.total}
                onClick={() => setOffset(offset + PAGE_LIMIT)}
                className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-slate-200 transition hover:bg-slate-800 disabled:opacity-40"
              >
                <span>Berikutnya</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
