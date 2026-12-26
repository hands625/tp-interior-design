'use client';

import React, { useState } from 'react';
import dynamic from 'next/dynamic';
import { Box, Calculator, Loader2, Ruler } from 'lucide-react';
import type { CameraPreset } from '@/components/Interior3DCanvas';
import {
  formatDateIndo,
  formatProjectCode,
  formatRupiah,
  STATUS_BADGE_MAP,
} from '@/lib/catalog-presets';
import type { RabSummary } from '@/lib/rab';
import type {
  DesignModule,
  HplItem,
  ProjectStatus,
  RoomDimensions,
  RoomType,
} from '@/types/interior';

const Interior3DCanvas = dynamic(
  () =>
    import('@/components/Interior3DCanvas').then((mod) => mod.Interior3DCanvas),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full min-h-[320px] items-center justify-center rounded-2xl border border-slate-800 bg-slate-950 text-sm text-slate-400">
        <Loader2 className="mr-2 h-5 w-5 animate-spin text-amber-400" />
        Memuat tampilan 3D interaktif...
      </div>
    ),
  },
);

interface PreviewClientProps {
  project: {
    id: string;
    customer_name: string;
    room_type: RoomType;
    status: ProjectStatus;
    room_dimensions: RoomDimensions;
    design_data: DesignModule[];
    created_at: string;
  };
  hplCatalog: HplItem[];
  rab: RabSummary;
}

export function PreviewClient({
  project,
  hplCatalog,
  rab,
}: PreviewClientProps) {
  const [selectedModuleId, setSelectedModuleId] = useState<string | null>(
    project.design_data[0]?.id ?? null,
  );
  const [sketchupMode, setSketchupMode] = useState(true);
  const [cameraPreset, setCameraPreset] = useState<{
    mode: CameraPreset;
    seq: number;
  }>({ mode: 'iso', seq: 0 });

  const projectCode = formatProjectCode(project.id, project.created_at);
  const badge = STATUS_BADGE_MAP[project.status] ?? STATUS_BADGE_MAP.Penawaran;

  return (
    <div className="min-h-screen bg-slate-900">
      <header className="border-b border-slate-800 bg-slate-950/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400 ring-1 ring-amber-500/30">
              <Box className="h-5 w-5" />
            </span>
            <div>
              <div className="text-sm font-bold text-white sm:text-base">
                TP Interior Design
              </div>
              <div className="text-[11px] text-slate-400">
                Preview Desain 3D &amp; Rincian Penawaran
              </div>
            </div>
          </div>

          <span
            className={`rounded-full border px-3 py-1 text-xs font-semibold ${badge.bg} ${badge.text} ${badge.border}`}
          >
            {project.status}
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-5 px-4 py-5 sm:px-6">
        {/* Identitas Proyek Klien */}
        <div className="flex flex-col gap-2 rounded-2xl border border-slate-800 bg-slate-950/80 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="font-mono text-xs font-semibold text-amber-400">
              {projectCode} • {formatDateIndo(project.created_at)}
            </div>
            <h1 className="mt-0.5 text-lg font-bold text-white sm:text-xl">
              Desain {project.room_type} — {project.customer_name}
            </h1>
            <p className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-400">
              <Ruler className="h-3.5 w-3.5 text-amber-400" />
              <span>
                Dimensi Ruangan: {project.room_dimensions.length} ×{' '}
                {project.room_dimensions.width} ×{' '}
                {project.room_dimensions.height} cm
              </span>
            </p>
          </div>
          <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-2.5 text-left sm:text-right">
            <div className="text-[11px] font-medium text-amber-300">
              Estimasi Total RAB
            </div>
            <div className="text-xl font-extrabold text-amber-400">
              {formatRupiah(rab.grandTotal)}
            </div>
          </div>
        </div>

        {/* 3D Read-Only + Rincian RAB */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <div className="relative h-[48vh] min-h-[320px] w-full lg:h-[580px]">
              <Interior3DCanvas
                room={project.room_dimensions}
                modules={project.design_data}
                hplCatalog={hplCatalog}
                selectedModuleId={selectedModuleId}
                readOnly
                sketchupMode={sketchupMode}
                cameraPreset={cameraPreset}
                onSelectModule={setSelectedModuleId}
              />

              <div className="absolute top-3 left-3 z-10 flex flex-wrap gap-1.5">
                {(
                  [
                    { mode: 'iso', label: 'Isometrik' },
                    { mode: 'front', label: 'Tampak Depan' },
                    { mode: 'top', label: 'Tampak Atas' },
                  ] as const
                ).map((cam) => (
                  <button
                    key={cam.mode}
                    type="button"
                    onClick={() =>
                      setCameraPreset((prev) => ({
                        mode: cam.mode,
                        seq: prev.seq + 1,
                      }))
                    }
                    className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-medium backdrop-blur transition ${
                      cameraPreset.mode === cam.mode
                        ? 'border-amber-400/60 bg-amber-500/20 text-amber-200'
                        : 'border-slate-700/80 bg-slate-950/75 text-slate-300 hover:bg-slate-900'
                    }`}
                  >
                    {cam.label}
                  </button>
                ))}

                <button
                  type="button"
                  onClick={() => setSketchupMode((prev) => !prev)}
                  className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold backdrop-blur transition ${
                    sketchupMode
                      ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200'
                      : 'border-slate-700/80 bg-slate-950/75 text-slate-400 hover:bg-slate-900 hover:text-slate-200'
                  }`}
                >
                  Mode SketchUp (Garis Tepi): {sketchupMode ? 'ON' : 'OFF'}
                </button>
              </div>

              <div className="pointer-events-none absolute right-3 bottom-3 left-3 text-[11px] text-slate-300">
                <span className="rounded-lg bg-slate-950/75 px-2.5 py-1 backdrop-blur">
                  Geser layar dengan jari untuk memutar • Cubit untuk zoom • Ketuk mebel untuk lihat ukuran
                </span>
              </div>
            </div>
          </div>

          {/* Rincian Ukuran & RAB */}
          <div className="space-y-4 rounded-2xl border border-slate-800 bg-slate-950/85 p-4 lg:col-span-5">
            <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
              <Calculator className="h-4 w-4 text-amber-400" />
              <h2 className="text-sm font-bold text-white">
                Rincian Ukuran &amp; Estimasi Biaya
              </h2>
            </div>

            {rab.moduleRows.length > 0 ? (
              <div className="overflow-x-auto rounded-xl border border-slate-800">
                <table className="fluid-table w-full text-left">
                  <thead className="bg-slate-900 text-slate-400">
                    <tr>
                      <th>Modul &amp; Motif HPL</th>
                      <th className="text-right">Volume</th>
                      <th className="text-right">Biaya</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/80">
                    {rab.moduleRows.map((row) => (
                      <tr
                        key={row.moduleId}
                        onClick={() => setSelectedModuleId(row.moduleId)}
                        className={`cursor-pointer transition hover:bg-slate-900/70 ${
                          selectedModuleId === row.moduleId
                            ? 'bg-amber-500/10'
                            : ''
                        }`}
                      >
                        <td>
                          <div className="font-semibold text-white">
                            {row.label}
                          </div>
                          <div className="text-[11px] text-slate-400">
                            {row.dimensionsText}
                          </div>
                          <div className="text-[11px] text-amber-300">
                            {row.hplCode} — {row.hplName}
                          </div>
                        </td>
                        <td className="text-right whitespace-nowrap text-slate-300">
                          {row.meters} {row.unitLabel}
                        </td>
                        <td className="text-right font-semibold whitespace-nowrap text-white">
                          {formatRupiah(row.subtotal)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-xs text-slate-400">
                Belum ada modul mebel yang ditambahkan.
              </p>
            )}

            {rab.accessoryRows.length > 0 ? (
              <div>
                <h3 className="mb-2 text-xs font-bold tracking-wider text-slate-300 uppercase">
                  Aksesoris Tambahan
                </h3>
                <div className="space-y-1.5 rounded-xl border border-slate-800 bg-slate-900/60 p-3 text-xs">
                  {rab.accessoryRows.map((acc) => (
                    <div
                      key={acc.key}
                      className="flex items-center justify-between text-slate-200"
                    >
                      <span>
                        {acc.label} ({acc.qty} {acc.unitLabel})
                      </span>
                      <span className="font-semibold text-amber-300">
                        {formatRupiah(acc.subtotal)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}

            <div className="rounded-2xl border border-amber-500/40 bg-slate-900 p-3.5 text-xs">
              <div className="flex justify-between text-slate-300">
                <span>Total Mebel ({rab.totalModulesMeters} m)</span>
                <span>{formatRupiah(rab.totalModulesCost)}</span>
              </div>
              <div className="mt-1 flex justify-between text-slate-300">
                <span>Total Aksesoris</span>
                <span>{formatRupiah(rab.totalAccessoriesCost)}</span>
              </div>
              <div className="my-2 border-t border-slate-800" />
              <div className="flex items-center justify-between">
                <span className="font-bold text-white uppercase">
                  Total Estimasi RAB
                </span>
                <span className="text-base font-extrabold text-amber-400">
                  {formatRupiah(rab.grandTotal)}
                </span>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
