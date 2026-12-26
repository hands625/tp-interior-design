'use client';

import React, { useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import {
  ArrowLeft,
  Box,
  Calculator,
  Camera,
  Check,
  ChevronDown,
  Copy,
  Eye,
  FileDown,
  Layers,
  Loader2,
  MessageCircle,
  PackagePlus,
  PenTool,
  RotateCw,
  Save,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Ungroup,
  Zap,
} from 'lucide-react';
import { HandSketchCanvas } from '@/components/HandSketchCanvas';
import type { CameraPreset } from '@/components/Interior3DCanvas';
import { QuickEstimateView } from '@/components/QuickEstimateView';
import { SurveyPhotoUploader } from '@/components/SurveyPhotoUploader';
import { useToast } from '@/components/ToastProvider';
import {
  ACCESSORY_CATALOG,
  formatProjectCode,
  formatRupiah,
  getHplSwatchColor,
  MODULE_PRESETS,
  normalizeWaNumber,
  PRESET_CATEGORIES,
  ROOM_TYPES,
  STATUS_BADGE_MAP,
  type ModulePreset,
  type PresetCategory,
} from '@/lib/catalog-presets';
import { invalidateCachePrefix } from '@/lib/client-cache';
import { exportProjectQuotationPdf } from '@/lib/pdf-export';
import { calculateRabSummary, sanitizeAccessoriesState } from '@/lib/rab';
import { buildModulesFromPrompt } from '@/lib/smart-builder';
import { constrainAndSnapModule } from '@/lib/spatial';
import { canUngroupModule, ungroupDesignModule } from '@/lib/ungroup';
import type {
  AccessoryKey,
  DesignModule,
  HplItem,
  ProjectRecord,
  ProjectStatus,
  QuickEstimateItem,
  RoomDimensions,
  RoomType,
} from '@/types/interior';

const Interior3DCanvas = dynamic(
  () =>
    import('@/components/Interior3DCanvas').then((mod) => mod.Interior3DCanvas),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full min-h-[300px] items-center justify-center rounded-2xl border border-slate-800 bg-slate-950 text-sm text-slate-400">
        <Loader2 className="mr-2 h-5 w-5 animate-spin text-amber-400" />
        Memuat studio 3D...
      </div>
    ),
  },
);

type WorkspaceMode = '3d' | 'sketch' | 'quick';
type BottomNavTab = 'add' | 'edit' | 'mode' | 'rab';
type DesktopTab = 'modules' | 'edit' | 'rab' | 'survey';

interface ProjectStudioClientProps {
  initialProject: ProjectRecord;
  initialHpl: HplItem[];
}

export function ProjectStudioClient({
  initialProject,
  initialHpl,
}: ProjectStudioClientProps) {
  const { showToast, confirmDialog } = useToast();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [project, setProject] = useState<ProjectRecord>({
    ...initialProject,
    design_data: Array.isArray(initialProject.design_data)
      ? initialProject.design_data
      : [],
    survey_photos: Array.isArray(initialProject.survey_photos)
      ? initialProject.survey_photos
      : [],
    accessories: sanitizeAccessoriesState(initialProject.accessories),
    room_dimensions: initialProject.room_dimensions ?? {
      length: 400,
      width: 300,
      height: 280,
    },
  });

  const [hplCatalog] = useState<HplItem[]>(initialHpl);
  const [workspaceMode, setWorkspaceMode] = useState<WorkspaceMode>('3d');
  const [desktopTab, setDesktopTab] = useState<DesktopTab>('modules');
  const [mobileSheetTab, setMobileSheetTab] = useState<BottomNavTab | null>(null);

  const [selectedModuleId, setSelectedModuleId] = useState<string | null>(
    project.design_data[0]?.id ?? null,
  );
  const [presetCategory, setPresetCategory] = useState<PresetCategory | 'Semua'>(
    initialProject.room_type,
  );
  const [smartPrompt, setSmartPrompt] = useState('');
  const [hplTarget, setHplTarget] = useState<'primary' | 'accent'>('primary');
  const [sketchupMode, setSketchupMode] = useState(true);
  const [cameraPreset, setCameraPreset] = useState<{
    mode: CameraPreset;
    seq: number;
  }>({ mode: 'iso', seq: 0 });
  const [saving, setSaving] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);

  const projectCode = formatProjectCode(project.id, project.created_at);

  const rab = useMemo(
    () =>
      calculateRabSummary(
        project.design_data,
        project.accessories,
        hplCatalog,
      ),
    [project.design_data, project.accessories, hplCatalog],
  );

  const selectedModule = useMemo(
    () => project.design_data.find((m) => m.id === selectedModuleId) ?? null,
    [project.design_data, selectedModuleId],
  );

  const visiblePresets = useMemo(() => {
    if (presetCategory === 'Semua') return MODULE_PRESETS;
    return MODULE_PRESETS.filter((p) => p.category === presetCategory);
  }, [presetCategory]);

  const handleAddModule = (
    preset: ModulePreset,
    variant?: { name: string; length: number; width: number; height: number },
  ) => {
    const defaultHplId = hplCatalog[0]?.id ?? '';
    const raw: DesignModule = {
      id: `mod-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      type: preset.type,
      label: preset.label,
      variant: variant?.name ?? preset.variants[0]?.name,
      length: variant?.length ?? preset.defaultLength,
      width: variant?.width ?? preset.defaultWidth,
      height: variant?.height ?? preset.defaultHeight,
      x: 0,
      y: preset.defaultElevation,
      z: -project.room_dimensions.width / 2 + (variant?.width ?? preset.defaultWidth) / 2,
      rotationY: 0,
      hplId: defaultHplId,
    };

    const snapped = constrainAndSnapModule(raw, project.room_dimensions, true);
    setProject((prev) => ({
      ...prev,
      design_data: [...prev.design_data, snapped],
    }));
    setSelectedModuleId(snapped.id);
    setWorkspaceMode('3d');
    showToast(`${preset.label} ditambahkan ke ruangan.`, 'success');
  };

  const handleSmartBuild = (e: React.FormEvent) => {
    e.preventDefault();
    if (!smartPrompt.trim()) {
      showToast('Ketik model mebel yang ingin dirakit terlebih dahulu.', 'error');
      return;
    }

    const result = buildModulesFromPrompt(
      smartPrompt,
      project.room_dimensions,
      hplCatalog,
    );
    setProject((prev) => ({
      ...prev,
      design_data: [...prev.design_data, ...result.modules],
    }));
    if (result.modules[0]) {
      setSelectedModuleId(result.modules[0].id);
    }
    setWorkspaceMode('3d');
    setSmartPrompt('');
    setMobileSheetTab(null);
    showToast(result.summary, 'success');
  };

  const handleUpdateModule = (updated: DesignModule) => {
    const snapped = constrainAndSnapModule(
      updated,
      project.room_dimensions,
      false,
    );
    setProject((prev) => ({
      ...prev,
      design_data: prev.design_data.map((m) =>
        m.id === snapped.id ? snapped : m,
      ),
    }));
  };

  const handleSnapToBackWall = () => {
    if (!selectedModule) return;
    const updated = constrainAndSnapModule(
      { ...selectedModule, z: -project.room_dimensions.width / 2 },
      project.room_dimensions,
      true,
    );
    handleUpdateModule(updated);
  };

  const handleSnapToLeftWall = () => {
    if (!selectedModule) return;
    const updated = constrainAndSnapModule(
      { ...selectedModule, x: -project.room_dimensions.length / 2 },
      project.room_dimensions,
      true,
    );
    handleUpdateModule(updated);
  };

  const handleRotateBy = (deltaDeg: number) => {
    if (!selectedModule) return;
    const updated = constrainAndSnapModule(
      { ...selectedModule, rotationY: (selectedModule.rotationY + deltaDeg) % 360 },
      project.room_dimensions,
      false,
    );
    handleUpdateModule(updated);
  };

  const handleDuplicateSelectedModule = () => {
    if (!selectedModule) return;
    const halfRoomX = project.room_dimensions.length / 2;
    const shiftRightX = selectedModule.x + selectedModule.length;
    const shiftLeftX = selectedModule.x - selectedModule.length;
    let nextX = selectedModule.x + 25;
    let nextZ = selectedModule.z;

    if (shiftRightX + selectedModule.length / 2 <= halfRoomX) {
      nextX = shiftRightX;
    } else if (shiftLeftX - selectedModule.length / 2 >= -halfRoomX) {
      nextX = shiftLeftX;
    } else {
      nextZ = selectedModule.z + 25;
    }

    const cloned = constrainAndSnapModule(
      {
        ...selectedModule,
        id: `mod-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        x: nextX,
        z: nextZ,
      },
      project.room_dimensions,
      false,
    );

    setProject((prev) => ({
      ...prev,
      design_data: [...prev.design_data, cloned],
    }));
    setSelectedModuleId(cloned.id);
    showToast(`"${selectedModule.label}" berhasil diduplikat.`, 'success');
  };

  const handleUngroupSelectedModule = () => {
    if (!selectedModule) return;
    const parts = ungroupDesignModule(selectedModule, project.room_dimensions);
    if (!parts || parts.length === 0) return;

    setProject((prev) => {
      const nextModules: DesignModule[] = [];
      for (const item of prev.design_data) {
        if (item.id === selectedModule.id) {
          nextModules.push(...parts);
        } else {
          nextModules.push(item);
        }
      }
      return { ...prev, design_data: nextModules };
    });
    setSelectedModuleId(parts[0].id);
    showToast(
      `"${selectedModule.label}" dipecah menjadi ${parts.length} bagian independen.`,
      'success',
    );
  };

  const handleDeleteSelectedModule = async () => {
    if (!selectedModule) return;
    const ok = await confirmDialog({
      title: 'Hapus Modul Mebel?',
      description: `Modul "${selectedModule.label}" akan dihapus dari desain 3D dan RAB.`,
      confirmLabel: 'Hapus',
      danger: true,
    });
    if (!ok) return;

    setProject((prev) => ({
      ...prev,
      design_data: prev.design_data.filter((m) => m.id !== selectedModule.id),
    }));
    setSelectedModuleId(null);
  };

  const handleRoomDimensionChange = (
    key: keyof RoomDimensions,
    value: number,
  ) => {
    const nextRoom: RoomDimensions = {
      ...project.room_dimensions,
      [key]: Math.max(50, Math.round(value) || 100),
    };
    setProject((prev) => ({
      ...prev,
      room_dimensions: nextRoom,
      design_data: prev.design_data.map((m) =>
        constrainAndSnapModule(m, nextRoom, false),
      ),
    }));
  };

  const handleToggleAccessory = (key: AccessoryKey, checked: boolean) => {
    setProject((prev) => ({
      ...prev,
      accessories: {
        ...prev.accessories,
        [key]: {
          checked,
          qty: Math.max(1, prev.accessories[key]?.qty || 1),
        },
      },
    }));
  };

  const handleAccessoryQty = (key: AccessoryKey, qty: number) => {
    setProject((prev) => ({
      ...prev,
      accessories: {
        ...prev.accessories,
        [key]: {
          checked: prev.accessories[key]?.checked ?? true,
          qty: Math.max(1, Math.round(qty) || 1),
        },
      },
    }));
  };

  const handleQuickItemsChange = (nextQuickItems: QuickEstimateItem[]) => {
    setProject((prev) => ({
      ...prev,
      accessories: {
        ...prev.accessories,
        quick_items: nextQuickItems,
      },
    }));
  };

  const saveProject = async (
    silent = false,
    overridePhotos?: string[],
  ): Promise<ProjectRecord | null> => {
    setSaving(true);
    try {
      const res = await fetch(`/api/projects/${project.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customer_name: project.customer_name,
          customer_phone: project.customer_phone,
          address: project.address,
          room_type: project.room_type,
          status: project.status,
          room_dimensions: project.room_dimensions,
          survey_photos: overridePhotos ?? project.survey_photos,
          design_data: project.design_data,
          accessories: project.accessories,
        }),
      });
      const data = (await res.json()) as { item?: ProjectRecord; error?: string };
      if (!res.ok || !data.item) {
        throw new Error(data.error || 'Gagal menyimpan desain proyek.');
      }

      setProject(data.item);
      invalidateCachePrefix('projects');
      if (!silent) {
        showToast('Desain & RAB berhasil disimpan ke database.', 'success');
      }
      return data.item;
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Gagal menyimpan proyek.',
        'error',
      );
      return null;
    } finally {
      setSaving(false);
    }
  };

  const handleSketchSaved = async (url: string) => {
    const nextPhotos = [...project.survey_photos, url];
    setProject((prev) => ({ ...prev, survey_photos: nextPhotos }));
    await saveProject(true, nextPhotos);
  };

  const handleExportPdf = async () => {
    setExportingPdf(true);
    try {
      const saved = await saveProject(true);
      await exportProjectQuotationPdf({
        project: saved ?? project,
        rab,
        canvasElement: workspaceMode === '3d' ? canvasRef.current : null,
      });
      showToast('Surat Penawaran PDF berhasil diunduh.', 'success');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Gagal mengekspor PDF.',
        'error',
      );
    } finally {
      setExportingPdf(false);
    }
  };

  const handleCopyPreviewLink = async () => {
    const url = `${window.location.origin}/preview/${project.id}`;
    await navigator.clipboard.writeText(url);
    showToast('Tautan preview 3D pelanggan disalin ke clipboard.', 'success');
  };

  const handleSendWhatsApp = async () => {
    await saveProject(true);
    const waPhone = normalizeWaNumber(project.customer_phone);
    const previewUrl = `${window.location.origin}/preview/${project.id}`;
    const text =
      `Halo Kak ${project.customer_name}, berikut rancangan desain dan estimasi RAB untuk proyek ${project.room_type} (${projectCode}) dari *TP Interior Design*:%0A%0A` +
      `• Dimensi Ruang: ${project.room_dimensions.length} × ${project.room_dimensions.width} × ${project.room_dimensions.height} cm%0A` +
      `• Jumlah Item: ${rab.moduleRows.length} unit (${rab.totalModulesMeters} m/m²)%0A` +
      `• Estimasi Total RAB: *${formatRupiah(rab.grandTotal)}*%0A%0A` +
      `Silakan putar & lihat tampilan 3D interaktifnya di HP lewat tautan berikut:%0A${encodeURIComponent(previewUrl)}`;

    window.open(`https://wa.me/${waPhone}?text=${text}`, '_blank', 'noopener');
  };

  const badge = STATUS_BADGE_MAP[project.status] ?? STATUS_BADGE_MAP.Survei;

  // ============================================================================
  // SHARED PANEL CONTENT BUILDERS (Dipakai oleh Desktop Tab & Mobile Bottom Sheet)
  // ============================================================================

  const renderAddAndSmartBuilderPanel = () => (
    <div className="space-y-4">
      {/* Smart Builder */}
      <form
        onSubmit={handleSmartBuild}
        className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-3"
      >
        <div className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-amber-300">
          <Sparkles className="h-4 w-4" />
          <span>Smart Builder (Ketik Model -&gt; Rakit 3D)</span>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            type="text"
            value={smartPrompt}
            onChange={(e) => setSmartPrompt(e.target.value)}
            placeholder="Contoh: Backdrop TV 240x220 marmer kisi-kisi"
            className="min-h-[44px] flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
          />
          <button
            type="submit"
            className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-bold text-slate-950 transition hover:bg-amber-400"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>Rakit 3D</span>
          </button>
        </div>
        <p className="mt-1.5 text-[10px] text-slate-300">
          Contoh lain: &quot;Etalase HP 150x100&quot;, &quot;Kitchen set 200x80 walnut&quot;, &quot;Lemari full plafon 180x270 putih&quot;.
        </p>
      </form>

      {/* Filter Kategori Katalog */}
      <div>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-xs font-bold tracking-wider text-slate-300 uppercase">
            Katalog Modul 3D
          </h2>
          <span className="text-[11px] text-slate-400">
            {visiblePresets.length} modul
          </span>
        </div>

        <div className="mb-3 flex flex-wrap gap-1.5">
          {PRESET_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setPresetCategory(cat.id)}
              className={`min-h-[36px] rounded-xl border px-2.5 py-1.5 text-[11px] font-semibold transition ${
                presetCategory === cat.id
                  ? 'border-amber-500 bg-amber-500/20 text-amber-200'
                  : 'border-slate-800 bg-slate-900 text-slate-400 hover:border-slate-700 hover:text-slate-200'
              }`}
            >
              {cat.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setPresetCategory('Semua')}
            className={`min-h-[36px] rounded-xl border px-2.5 py-1.5 text-[11px] font-semibold transition ${
              presetCategory === 'Semua'
                ? 'border-amber-500 bg-amber-500/20 text-amber-200'
                : 'border-slate-800 bg-slate-900 text-slate-400 hover:border-slate-700 hover:text-slate-200'
            }`}
          >
            Semua
          </button>
        </div>

        <div className="grid grid-cols-1 gap-2">
          {visiblePresets.map((preset) => (
            <div
              key={preset.type}
              className="rounded-xl border border-slate-800 bg-slate-900/70 p-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-sm font-semibold text-white">
                    {preset.label}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    {preset.description}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleAddModule(preset)}
                  className="min-h-[44px] shrink-0 rounded-xl bg-amber-500 px-3 py-2 text-xs font-bold text-slate-950 transition hover:bg-amber-400"
                >
                  + Tambah
                </button>
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {preset.variants.map((v) => (
                  <button
                    key={v.name}
                    type="button"
                    onClick={() => handleAddModule(preset, v)}
                    className="min-h-[36px] rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-[11px] text-slate-300 transition hover:border-amber-500/40 hover:text-amber-200"
                  >
                    {v.name} ({v.length}cm)
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );

  const renderEditAndHplPanel = () => (
    <div className="space-y-4">
      {selectedModule ? (
        <>
          <div className="rounded-2xl border border-amber-500/40 bg-slate-900 p-3.5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="text-[11px] font-semibold tracking-wider text-amber-400 uppercase">
                  Modul Terpilih
                </span>
                <h3 className="text-sm font-bold text-white">
                  {selectedModule.label}
                </h3>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {canUngroupModule(selectedModule.type) ? (
                  <button
                    type="button"
                    onClick={handleUngroupSelectedModule}
                    className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-sky-500/40 bg-sky-500/15 px-3 py-2 text-xs font-semibold text-sky-300 transition hover:bg-sky-500/25"
                  >
                    <Ungroup className="h-3.5 w-3.5" />
                    <span>Pecah Jadi Bagian Terpisah</span>
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={handleDuplicateSelectedModule}
                  className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/15 px-3 py-2 text-xs font-semibold text-amber-300 transition hover:bg-amber-500/25"
                >
                  <Copy className="h-3.5 w-3.5" />
                  <span>Duplikat</span>
                </button>
                <button
                  type="button"
                  onClick={handleDeleteSelectedModule}
                  className="flex min-h-[44px] items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs font-medium text-rose-300 transition hover:bg-rose-500/20"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Hapus</span>
                </button>
              </div>
            </div>

            {/* Input Dimensi P x L x T */}
            <div className="grid grid-cols-3 gap-2">
              <label className="block">
                <span className="text-[11px] text-slate-400">Panjang (cm)</span>
                <input
                  type="number"
                  min={2}
                  max={project.room_dimensions.length}
                  value={selectedModule.length}
                  onChange={(e) =>
                    handleUpdateModule({
                      ...selectedModule,
                      length: Number(e.target.value),
                    })
                  }
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-sm text-white focus:border-amber-500 focus:outline-none"
                />
              </label>
              <label className="block">
                <span className="text-[11px] text-slate-400">Lebar (cm)</span>
                <input
                  type="number"
                  min={2}
                  max={project.room_dimensions.width}
                  value={selectedModule.width}
                  onChange={(e) =>
                    handleUpdateModule({
                      ...selectedModule,
                      width: Number(e.target.value),
                    })
                  }
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-sm text-white focus:border-amber-500 focus:outline-none"
                />
              </label>
              <label className="block">
                <span className="text-[11px] text-slate-400">Tinggi (cm)</span>
                <input
                  type="number"
                  min={2}
                  max={project.room_dimensions.height}
                  value={selectedModule.height}
                  onChange={(e) =>
                    handleUpdateModule({
                      ...selectedModule,
                      height: Number(e.target.value),
                    })
                  }
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-sm text-white focus:border-amber-500 focus:outline-none"
                />
              </label>
            </div>

            {/* Kontrol Geser Presisi X, Y, Z & Rotasi */}
            <div className="mt-3 space-y-2.5 border-t border-slate-800 pt-3">
              {(
                [
                  {
                    axis: 'x' as const,
                    label: 'Posisi X (Kiri - Kanan)',
                    min: -Math.round(project.room_dimensions.length / 2),
                    max: Math.round(project.room_dimensions.length / 2),
                    value: selectedModule.x,
                  },
                  {
                    axis: 'y' as const,
                    label: 'Posisi Y (Tinggi dari Lantai)',
                    min: 0,
                    max: Math.max(
                      0,
                      project.room_dimensions.height - selectedModule.height,
                    ),
                    value: selectedModule.y,
                  },
                  {
                    axis: 'z' as const,
                    label: 'Posisi Z (Maju - Mundur)',
                    min: -Math.round(project.room_dimensions.width / 2),
                    max: Math.round(project.room_dimensions.width / 2),
                    value: selectedModule.z,
                  },
                ] as const
              ).map((ctrl) => (
                <div
                  key={ctrl.axis}
                  className="rounded-xl border border-slate-800 bg-slate-950/60 p-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-medium text-slate-300">
                      {ctrl.label}
                    </span>
                    <div className="flex items-center gap-1">
                      {[-5, -1].map((delta) => (
                        <button
                          key={delta}
                          type="button"
                          onClick={() =>
                            handleUpdateModule({
                              ...selectedModule,
                              [ctrl.axis]: ctrl.value + delta,
                            })
                          }
                          className="min-h-[38px] min-w-[34px] rounded-lg border border-slate-700 bg-slate-800 px-2 py-1 text-[11px] font-semibold text-slate-200 transition hover:bg-slate-700"
                        >
                          {delta}
                        </button>
                      ))}
                      <input
                        type="number"
                        min={ctrl.min}
                        max={ctrl.max}
                        value={ctrl.value}
                        onChange={(e) =>
                          handleUpdateModule({
                            ...selectedModule,
                            [ctrl.axis]: Number(e.target.value),
                          })
                        }
                        className="min-h-[38px] w-16 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-center text-xs text-white focus:border-amber-500 focus:outline-none"
                      />
                      {[1, 5].map((delta) => (
                        <button
                          key={delta}
                          type="button"
                          onClick={() =>
                            handleUpdateModule({
                              ...selectedModule,
                              [ctrl.axis]: ctrl.value + delta,
                            })
                          }
                          className="min-h-[38px] min-w-[34px] rounded-lg border border-slate-700 bg-slate-800 px-2 py-1 text-[11px] font-semibold text-slate-200 transition hover:bg-slate-700"
                        >
                          +{delta}
                        </button>
                      ))}
                      {ctrl.axis === 'y' ? (
                        <button
                          type="button"
                          onClick={() =>
                            handleUpdateModule({ ...selectedModule, y: 0 })
                          }
                          className="min-h-[38px] rounded-lg border border-slate-700 bg-slate-800 px-2 py-1 text-[11px] font-semibold text-amber-300 transition hover:bg-slate-700"
                        >
                          0
                        </button>
                      ) : null}
                    </div>
                  </div>
                  <input
                    type="range"
                    min={ctrl.min}
                    max={ctrl.max}
                    value={ctrl.value}
                    onChange={(e) =>
                      handleUpdateModule({
                        ...selectedModule,
                        [ctrl.axis]: Number(e.target.value),
                      })
                    }
                    className="mt-2 w-full accent-amber-500"
                  />
                </div>
              ))}

              <div className="flex flex-wrap gap-1.5 pt-1">
                <button
                  type="button"
                  onClick={() => handleRotateBy(45)}
                  className="flex min-h-[44px] items-center gap-1 rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-medium text-slate-200 transition hover:bg-slate-700"
                >
                  <RotateCw className="h-3.5 w-3.5 text-amber-400" />
                  <span>+45°</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleRotateBy(90)}
                  className="flex min-h-[44px] items-center gap-1 rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-medium text-slate-200 transition hover:bg-slate-700"
                >
                  <RotateCw className="h-3.5 w-3.5 text-amber-400" />
                  <span>+90° ({selectedModule.rotationY}°)</span>
                </button>
                <button
                  type="button"
                  onClick={handleSnapToBackWall}
                  className="min-h-[44px] rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-medium text-slate-200 transition hover:bg-slate-700"
                >
                  Dinding Belakang
                </button>
                <button
                  type="button"
                  onClick={handleSnapToLeftWall}
                  className="min-h-[44px] rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-medium text-slate-200 transition hover:bg-slate-700"
                >
                  Dinding Kiri
                </button>
              </div>
            </div>
          </div>

          {/* Pemilih Motif HPL 2-Tone */}
          <div className="space-y-2.5 rounded-2xl border border-slate-800 bg-slate-900/70 p-3.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold tracking-wider text-slate-300 uppercase">
                Motif HPL (Bisa 2-Tone)
              </span>
              {selectedModule.accentHplId &&
              selectedModule.accentHplId !== selectedModule.hplId ? (
                <button
                  type="button"
                  onClick={() => {
                    handleUpdateModule({
                      ...selectedModule,
                      accentHplId: undefined,
                    });
                    showToast('Motif aksen disamakan kembali (1 warna).', 'info');
                  }}
                  className="text-xs font-medium text-amber-400 hover:underline"
                >
                  Reset 1 Warna
                </button>
              ) : null}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setHplTarget('primary')}
                className={`min-h-[44px] rounded-xl border px-3 py-2 text-left text-xs font-semibold transition ${
                  hplTarget === 'primary'
                    ? 'border-amber-500 bg-amber-500/20 text-amber-200'
                    : 'border-slate-700 bg-slate-950 text-slate-400'
                }`}
              >
                <div>Motif Utama</div>
                <div className="text-[10px] font-normal opacity-80">
                  Bodi / Panel Belakang
                </div>
              </button>
              <button
                type="button"
                onClick={() => setHplTarget('accent')}
                className={`min-h-[44px] rounded-xl border px-3 py-2 text-left text-xs font-semibold transition ${
                  hplTarget === 'accent'
                    ? 'border-amber-500 bg-amber-500/20 text-amber-200'
                    : 'border-slate-700 bg-slate-950 text-slate-400'
                }`}
              >
                <div>Motif Aksen (2-Tone)</div>
                <div className="text-[10px] font-normal opacity-80">
                  Top Table / Pintu / Laci
                </div>
              </button>
            </div>

            <div className="grid grid-cols-1 gap-2">
              {hplCatalog.map((item) => {
                const activeId =
                  hplTarget === 'accent'
                    ? selectedModule.accentHplId ?? selectedModule.hplId
                    : selectedModule.hplId;
                const isUsed = activeId === item.id;
                const swatch = getHplSwatchColor(item);

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      if (hplTarget === 'accent') {
                        handleUpdateModule({
                          ...selectedModule,
                          accentHplId: item.id,
                        });
                        showToast(`Motif aksen ${item.name} diterapkan.`, 'success');
                      } else {
                        handleUpdateModule({
                          ...selectedModule,
                          hplId: item.id,
                        });
                        showToast(`Motif utama ${item.name} diterapkan.`, 'success');
                      }
                    }}
                    className={`flex min-h-[54px] items-center gap-3 rounded-xl border p-2.5 text-left transition ${
                      isUsed
                        ? 'border-amber-500 bg-amber-500/10'
                        : 'border-slate-800 bg-slate-950 hover:border-slate-700'
                    }`}
                  >
                    <div
                      className="h-10 w-10 shrink-0 overflow-hidden rounded-lg border border-slate-700"
                      style={{ backgroundColor: swatch }}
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
                    <div className="min-w-0 flex-1">
                      <div className="text-[11px] font-semibold text-amber-400">
                        {item.brand} • {item.code}
                      </div>
                      <div className="truncate text-xs font-semibold text-white">
                        {item.name}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {formatRupiah(item.price_per_meter)} / m
                      </div>
                    </div>
                    {isUsed ? (
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-amber-500 text-slate-950">
                        <Check className="h-4 w-4" />
                      </span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>
        </>
      ) : (
        <div className="rounded-xl border border-dashed border-slate-800 p-5 text-center text-xs text-slate-400">
          Ketuk salah satu modul mebel di layar 3D terlebih dahulu (atau tambah modul dari menu + Modul) untuk mengubah ukuran, posisi X/Y/Z, pecah modul, dan motif HPL.
        </div>
      )}
    </div>
  );

  const renderRabAndExportPanel = () => (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          disabled={exportingPdf}
          onClick={handleExportPdf}
          className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-amber-500 px-3 py-2 text-xs font-bold text-slate-950 transition hover:bg-amber-400 disabled:opacity-50"
        >
          {exportingPdf ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <FileDown className="h-4 w-4" />
          )}
          <span>Export PDF</span>
        </button>

        <button
          type="button"
          onClick={handleSendWhatsApp}
          className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3 py-2 text-xs font-bold text-emerald-300 transition hover:bg-emerald-500/25"
        >
          <MessageCircle className="h-4 w-4" />
          <span>Kirim WA</span>
        </button>

        <button
          type="button"
          onClick={handleCopyPreviewLink}
          className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-200 transition hover:bg-slate-800"
        >
          <Copy className="h-3.5 w-3.5" />
          <span>Salin Link</span>
        </button>

        <Link
          href={`/preview/${project.id}`}
          target="_blank"
          className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-200 transition hover:bg-slate-800"
        >
          <Eye className="h-3.5 w-3.5" />
          <span>Preview Klien</span>
        </Link>
      </div>

      <div>
        <h2 className="mb-2 text-xs font-bold tracking-wider text-slate-300 uppercase">
          Rincian Item &amp; Modul ({rab.totalModulesMeters} m/m²)
        </h2>
        {rab.moduleRows.length > 0 ? (
          <div className="overflow-x-auto rounded-xl border border-slate-800">
            <table className="fluid-table w-full text-left">
              <thead className="bg-slate-900 text-slate-400">
                <tr>
                  <th>Modul &amp; HPL</th>
                  <th className="text-right">Volume</th>
                  <th className="text-right">Subtotal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80 bg-slate-950/60">
                {rab.moduleRows.map((row) => (
                  <tr
                    key={row.moduleId}
                    onClick={() => {
                      if (project.design_data.some((m) => m.id === row.moduleId)) {
                        setSelectedModuleId(row.moduleId);
                      }
                    }}
                    className="cursor-pointer transition hover:bg-slate-900/80"
                  >
                    <td>
                      <div className="font-semibold text-white">{row.label}</div>
                      <div className="text-[11px] text-slate-400">
                        {row.dimensionsText} • {row.hplCode}
                      </div>
                    </td>
                    <td className="text-right whitespace-nowrap text-slate-300">
                      {row.meters} {row.unitLabel}
                    </td>
                    <td className="text-right font-semibold whitespace-nowrap text-amber-300">
                      {formatRupiah(row.subtotal)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-slate-800 p-4 text-center text-xs text-slate-400">
            Belum ada modul atau item hitungan.
          </div>
        )}
      </div>

      {/* Checklist Aksesoris */}
      <div>
        <h2 className="mb-2 text-xs font-bold tracking-wider text-slate-300 uppercase">
          Aksesoris Tambahan
        </h2>
        <div className="space-y-2">
          {ACCESSORY_CATALOG.map((acc) => {
            const state = project.accessories[acc.key] ?? {
              checked: false,
              qty: 1,
            };
            const lineTotal = state.checked ? acc.price * state.qty : 0;

            return (
              <div
                key={acc.key}
                className={`rounded-xl border p-2.5 transition ${
                  state.checked
                    ? 'border-amber-500/40 bg-amber-500/10'
                    : 'border-slate-800 bg-slate-900/60'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <label className="flex min-h-[40px] flex-1 cursor-pointer items-center gap-2.5">
                    <input
                      type="checkbox"
                      checked={state.checked}
                      onChange={(e) =>
                        handleToggleAccessory(acc.key, e.target.checked)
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

                  {state.checked ? (
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        min={1}
                        max={999}
                        value={state.qty}
                        onChange={(e) =>
                          handleAccessoryQty(acc.key, Number(e.target.value))
                        }
                        className="min-h-[38px] w-16 rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 text-center text-xs text-white focus:border-amber-500 focus:outline-none"
                      />
                      <span className="text-[11px] text-slate-400">
                        {acc.unitLabel}
                      </span>
                    </div>
                  ) : null}
                </div>
                {state.checked ? (
                  <div className="mt-1 text-right text-xs font-semibold text-amber-300">
                    {formatRupiah(lineTotal)}
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      </div>

      {/* Grand Total Card */}
      <div className="rounded-2xl border border-amber-500/40 bg-slate-900 p-3.5">
        <div className="flex justify-between text-xs text-slate-300">
          <span>Subtotal Mebel ({rab.totalModulesMeters} m/m²)</span>
          <span>{formatRupiah(rab.totalModulesCost)}</span>
        </div>
        <div className="mt-1 flex justify-between text-xs text-slate-300">
          <span>Subtotal Aksesoris</span>
          <span>{formatRupiah(rab.totalAccessoriesCost)}</span>
        </div>
        <div className="my-2.5 border-t border-slate-800" />
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold tracking-wider text-slate-200 uppercase">
            Estimasi Total RAB
          </span>
          <span className="text-lg font-extrabold text-amber-400">
            {formatRupiah(rab.grandTotal)}
          </span>
        </div>
      </div>
    </div>
  );

  const renderSurveyPanel = () => (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="block">
          <span className="text-xs text-slate-400">Nama Pelanggan</span>
          <input
            type="text"
            value={project.customer_name}
            onChange={(e) =>
              setProject((prev) => ({
                ...prev,
                customer_name: e.target.value,
              }))
            }
            className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white focus:border-amber-500 focus:outline-none"
          />
        </label>
        <label className="block">
          <span className="text-xs text-slate-400">No. WhatsApp</span>
          <input
            type="text"
            value={project.customer_phone}
            onChange={(e) =>
              setProject((prev) => ({
                ...prev,
                customer_phone: e.target.value,
              }))
            }
            className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white focus:border-amber-500 focus:outline-none"
          />
        </label>
      </div>

      <label className="block">
        <span className="text-xs text-slate-400">Alamat Survei</span>
        <textarea
          rows={2}
          value={project.address}
          onChange={(e) =>
            setProject((prev) => ({ ...prev, address: e.target.value }))
          }
          className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white focus:border-amber-500 focus:outline-none"
        />
      </label>

      <div className="grid grid-cols-2 gap-3">
        <label className="block">
          <span className="text-xs text-slate-400">Jenis Ruangan</span>
          <select
            value={project.room_type}
            onChange={(e) =>
              setProject((prev) => ({
                ...prev,
                room_type: e.target.value as RoomType,
              }))
            }
            className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white focus:border-amber-500 focus:outline-none"
          >
            {ROOM_TYPES.map((rt) => (
              <option key={rt} value={rt}>
                {rt}
              </option>
            ))}
          </select>
        </label>

        <label className="block">
          <span className="text-xs text-slate-400">Status Proyek</span>
          <select
            value={project.status}
            onChange={(e) =>
              setProject((prev) => ({
                ...prev,
                status: e.target.value as ProjectStatus,
              }))
            }
            className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white focus:border-amber-500 focus:outline-none"
          >
            <option value="Survei">Survei</option>
            <option value="Penawaran">Penawaran</option>
            <option value="Deal">Deal</option>
            <option value="Batal">Batal</option>
          </select>
        </label>
      </div>

      <div>
        <span className="text-xs font-semibold text-slate-300">
          Dimensi Ruangan 3D (cm)
        </span>
        <div className="mt-1.5 grid grid-cols-3 gap-2">
          <label className="block">
            <span className="text-[11px] text-slate-400">Panjang</span>
            <input
              type="number"
              min={100}
              max={2000}
              value={project.room_dimensions.length}
              onChange={(e) =>
                handleRoomDimensionChange('length', Number(e.target.value))
              }
              className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-700 bg-slate-900 px-2.5 py-2 text-sm text-white focus:border-amber-500 focus:outline-none"
            />
          </label>
          <label className="block">
            <span className="text-[11px] text-slate-400">Lebar</span>
            <input
              type="number"
              min={100}
              max={2000}
              value={project.room_dimensions.width}
              onChange={(e) =>
                handleRoomDimensionChange('width', Number(e.target.value))
              }
              className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-700 bg-slate-900 px-2.5 py-2 text-sm text-white focus:border-amber-500 focus:outline-none"
            />
          </label>
          <label className="block">
            <span className="text-[11px] text-slate-400">Tinggi</span>
            <input
              type="number"
              min={180}
              max={600}
              value={project.room_dimensions.height}
              onChange={(e) =>
                handleRoomDimensionChange('height', Number(e.target.value))
              }
              className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-700 bg-slate-900 px-2.5 py-2 text-sm text-white focus:border-amber-500 focus:outline-none"
            />
          </label>
        </div>
      </div>

      <div className="border-t border-slate-800 pt-3">
        <h3 className="mb-2 text-xs font-bold tracking-wider text-slate-300 uppercase">
          Foto Survei &amp; Sketsa ({project.survey_photos.length})
        </h3>
        <SurveyPhotoUploader
          photos={project.survey_photos}
          folder={project.id}
          onChange={(nextPhotos) =>
            setProject((prev) => ({ ...prev, survey_photos: nextPhotos }))
          }
        />
      </div>
    </div>
  );

  const renderModeSwitcherPanel = () => (
    <div className="space-y-4">
      <div>
        <h2 className="mb-2 text-xs font-bold tracking-wider text-slate-300 uppercase">
          Pilih Mode Kerja Lapangan
        </h2>
        <div className="grid grid-cols-1 gap-2">
          {(
            [
              {
                id: '3d' as const,
                title: 'Tampilan Desain 3D',
                desc: 'Susun modul mebel 3D, geser X/Y/Z, & ganti motif HPL.',
                icon: Box,
              },
              {
                id: 'sketch' as const,
                title: 'Kanvas Sketsa Tangan',
                desc: 'Gambar coretan jari + label ukuran, simpan WebP ke PDF.',
                icon: PenTool,
              },
              {
                id: 'quick' as const,
                title: 'Mode Hitung Cepat',
                desc: 'Upload foto contoh konsumen, input panjang cm, & cetak PDF.',
                icon: Zap,
              },
            ] as const
          ).map((m) => {
            const Icon = m.icon;
            const active = workspaceMode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  setWorkspaceMode(m.id);
                  setMobileSheetTab(null);
                }}
                className={`flex min-h-[54px] items-center gap-3 rounded-xl border p-3 text-left transition ${
                  active
                    ? 'border-amber-500 bg-amber-500/15 text-amber-200'
                    : 'border-slate-800 bg-slate-900 text-slate-200 hover:border-slate-700'
                }`}
              >
                <Icon className="h-5 w-5 shrink-0 text-amber-400" />
                <div>
                  <div className="text-xs font-bold">{m.title}</div>
                  <div className="text-[11px] text-slate-400">{m.desc}</div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      <div className="border-t border-slate-800 pt-3">{renderSurveyPanel()}</div>
    </div>
  );

  // ============================================================================
  // SHARED MAIN WORKSPACE VIEWPORT (3D / SKETCH / QUICK ESTIMATE)
  // ============================================================================

  const renderMainViewport = () => {
    if (workspaceMode === 'sketch') {
      return (
        <HandSketchCanvas
          projectFolder={project.id}
          onSketchSaved={handleSketchSaved}
        />
      );
    }

    if (workspaceMode === 'quick') {
      return (
        <QuickEstimateView
          projectId={project.id}
          surveyPhotos={project.survey_photos}
          hplCatalog={hplCatalog}
          accessories={project.accessories}
          rab={rab}
          exportingPdf={exportingPdf}
          onChangePhotos={(next) =>
            setProject((prev) => ({ ...prev, survey_photos: next }))
          }
          onChangeQuickItems={handleQuickItemsChange}
          onToggleAccessory={handleToggleAccessory}
          onAccessoryQty={handleAccessoryQty}
          onExportPdf={handleExportPdf}
        />
      );
    }

    return (
      <div className="relative h-full w-full">
        <Interior3DCanvas
          room={project.room_dimensions}
          modules={project.design_data}
          hplCatalog={hplCatalog}
          selectedModuleId={selectedModuleId}
          sketchupMode={sketchupMode}
          cameraPreset={cameraPreset}
          onSelectModule={setSelectedModuleId}
          onUpdateModule={handleUpdateModule}
          onCanvasReady={(el) => {
            canvasRef.current = el;
          }}
        />

        {/* Camera Preset & Mode SketchUp Overlay */}
        <div className="absolute top-2.5 left-2.5 z-10 flex flex-wrap gap-1.5">
          {(
            [
              { mode: 'iso', label: 'Isometrik' },
              { mode: 'front', label: 'Depan' },
              { mode: 'top', label: 'Atas' },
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
            SketchUp: {sketchupMode ? 'ON' : 'OFF'}
          </button>
        </div>

        <div className="pointer-events-none absolute right-2.5 bottom-2.5 left-2.5 hidden justify-between text-[11px] text-slate-300 sm:flex">
          <span className="rounded-lg bg-slate-950/75 px-2.5 py-1 backdrop-blur">
            Ketuk modul untuk memilih, lalu geser di lantai (snap dinding aktif)
          </span>
        </div>
      </div>
    );
  };

  return (
    <>
      {/* ===================================================================== */}
      {/* MOBILE FULL-SCREEN LAYOUT (< 768px)                                   */}
      {/* ===================================================================== */}
      <div className="flex h-[100dvh] flex-col overflow-hidden bg-slate-900 md:hidden">
        {/* Header 1 Baris Ringkas */}
        <header className="flex h-13 shrink-0 items-center justify-between gap-2 border-b border-slate-800 bg-slate-950 px-2.5">
          <Link
            href="/"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-800 bg-slate-900 text-slate-200"
            aria-label="Kembali"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>

          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-bold text-white">
              {project.customer_name}
            </div>
            <div className="truncate text-[10px] text-amber-400">
              {formatRupiah(rab.grandTotal)} •{' '}
              {workspaceMode === '3d'
                ? 'Studio 3D'
                : workspaceMode === 'sketch'
                  ? 'Sketsa Tangan'
                  : 'Hitung Cepat'}
            </div>
          </div>

          <button
            type="button"
            disabled={saving}
            onClick={() => saveProject(false)}
            className="flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl bg-amber-500 px-3.5 py-1.5 text-xs font-bold text-slate-950 disabled:opacity-50"
          >
            {saving ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Save className="h-3.5 w-3.5" />
            )}
            <span>Simpan</span>
          </button>
        </header>

        {/* Kanvas Utama (>= 75% Tinggi Layar) */}
        <div className="min-h-0 flex-1 p-2 pb-[70px]">
          {renderMainViewport()}
        </div>

        {/* Collapsible Bottom Sheet (Max 45% Layar) */}
        {mobileSheetTab ? (
          <div className="fixed right-0 bottom-[62px] left-0 z-30 flex max-h-[45dvh] flex-col rounded-t-2xl border-t border-slate-700 bg-slate-950/95 shadow-2xl backdrop-blur-md">
            <div className="flex shrink-0 items-center justify-between border-b border-slate-800 px-3.5 py-2">
              <span className="text-xs font-bold tracking-wider text-amber-400 uppercase">
                {mobileSheetTab === 'add'
                  ? '+ Tambah Modul & Smart Builder'
                  : mobileSheetTab === 'edit'
                    ? 'Atur Ukuran, Posisi & HPL'
                    : mobileSheetTab === 'mode'
                      ? 'Ganti Mode & Data Survei'
                      : 'Ringkasan RAB & Export PDF'}
              </span>
              <button
                type="button"
                onClick={() => setMobileSheetTab(null)}
                className="flex min-h-[38px] items-center gap-1 rounded-xl border border-slate-700 bg-slate-900 px-3 py-1 text-xs font-semibold text-slate-200"
              >
                <ChevronDown className="h-4 w-4 text-amber-400" />
                <span>Tutup</span>
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-3.5">
              {mobileSheetTab === 'add'
                ? renderAddAndSmartBuilderPanel()
                : mobileSheetTab === 'edit'
                  ? renderEditAndHplPanel()
                  : mobileSheetTab === 'mode'
                    ? renderModeSwitcherPanel()
                    : renderRabAndExportPanel()}
            </div>
          </div>
        ) : null}

        {/* Fixed Bottom Navigation (4 Menu Ikon Tetap Tanpa Scroll Horizontal) */}
        <nav className="fixed right-0 bottom-0 left-0 z-40 grid h-[62px] grid-cols-4 border-t border-slate-800 bg-slate-950/95 backdrop-blur-md">
          {(
            [
              { id: 'add' as const, label: '+ Modul', icon: PackagePlus },
              { id: 'edit' as const, label: 'Atur', icon: SlidersHorizontal },
              { id: 'mode' as const, label: 'Mode', icon: Layers },
              { id: 'rab' as const, label: 'RAB & PDF', icon: Calculator },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = mobileSheetTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() =>
                  setMobileSheetTab((prev) => (prev === item.id ? null : item.id))
                }
                className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-semibold transition ${
                  active
                    ? 'bg-amber-500/15 text-amber-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon className="h-5 w-5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* ===================================================================== */}
      {/* DESKTOP / TABLET SPLIT LAYOUT (>= 768px)                              */}
      {/* ===================================================================== */}
      <div className="mx-auto hidden max-w-7xl px-4 py-4 md:block sm:px-6">
        {/* Header Bar */}
        <div className="mb-4 flex flex-col gap-3 rounded-2xl border border-slate-800 bg-slate-950/80 p-3.5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-3">
            <Link
              href="/"
              className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-slate-700 bg-slate-900 text-slate-300 transition hover:bg-slate-800 hover:text-white"
              aria-label="Kembali ke daftar proyek"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-xs font-semibold text-amber-400">
                  {projectCode}
                </span>
                <span
                  className={`rounded-full border px-2 py-0.5 text-[11px] font-medium ${badge.bg} ${badge.text} ${badge.border}`}
                >
                  {project.status}
                </span>
                <span className="rounded-full bg-slate-800 px-2 py-0.5 text-[11px] text-slate-300">
                  {project.room_type}
                </span>
              </div>
              <h1 className="mt-0.5 text-lg font-bold text-white">
                {project.customer_name}
              </h1>
              <p className="text-xs text-slate-400">
                Ruangan {project.room_dimensions.length} ×{' '}
                {project.room_dimensions.width} ×{' '}
                {project.room_dimensions.height} cm • Total RAB:{' '}
                <strong className="text-amber-400">
                  {formatRupiah(rab.grandTotal)}
                </strong>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Desktop Mode Switcher */}
            <div className="flex rounded-xl border border-slate-800 bg-slate-900 p-1">
              {(
                [
                  { id: '3d' as const, label: '3D Studio', icon: Box },
                  { id: 'sketch' as const, label: 'Sketsa', icon: PenTool },
                  { id: 'quick' as const, label: 'Hitung Cepat', icon: Zap },
                ] as const
              ).map((m) => {
                const Icon = m.icon;
                const active = workspaceMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setWorkspaceMode(m.id)}
                    className={`flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                      active
                        ? 'bg-amber-500 text-slate-950'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{m.label}</span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              disabled={saving}
              onClick={() => saveProject(false)}
              className="flex items-center gap-1.5 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-semibold text-slate-950 transition hover:bg-amber-400 disabled:opacity-50"
            >
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              <span>Simpan</span>
            </button>

            <button
              type="button"
              disabled={exportingPdf}
              onClick={handleExportPdf}
              className="flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-200 transition hover:bg-slate-800 disabled:opacity-50"
            >
              {exportingPdf ? (
                <Loader2 className="h-4 w-4 animate-spin text-amber-400" />
              ) : (
                <FileDown className="h-4 w-4 text-amber-400" />
              )}
              <span>Export PDF</span>
            </button>

            <button
              type="button"
              onClick={handleSendWhatsApp}
              className="flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3 py-2 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/25"
            >
              <MessageCircle className="h-4 w-4" />
              <span>Kirim WA</span>
            </button>
          </div>
        </div>

        {/* Main Split Workspace */}
        <div className="grid grid-cols-12 gap-4">
          <div className="col-span-7">
            <div className="h-[calc(100vh-200px)] min-h-[540px] w-full">
              {renderMainViewport()}
            </div>
          </div>

          <div className="col-span-5 flex h-[calc(100vh-200px)] min-h-[540px] flex-col rounded-2xl border border-slate-800 bg-slate-950/85">
            <div className="grid grid-cols-4 gap-1 border-b border-slate-800 p-2">
              {(
                [
                  { id: 'modules' as const, label: '+ Modul', icon: PackagePlus },
                  { id: 'edit' as const, label: 'Atur & HPL', icon: SlidersHorizontal },
                  { id: 'rab' as const, label: 'RAB & PDF', icon: Calculator },
                  { id: 'survey' as const, label: 'Survei', icon: Camera },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                const active = desktopTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setDesktopTab(tab.id)}
                    className={`flex items-center justify-center gap-1.5 rounded-xl px-2 py-2 text-xs font-semibold transition ${
                      active
                        ? 'bg-amber-500/15 text-amber-300 ring-1 ring-amber-500/30'
                        : 'text-slate-400 hover:bg-slate-900 hover:text-slate-200'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex-1 overflow-y-auto p-4">
              {desktopTab === 'modules'
                ? renderAddAndSmartBuilderPanel()
                : desktopTab === 'edit'
                  ? renderEditAndHplPanel()
                  : desktopTab === 'rab'
                    ? renderRabAndExportPanel()
                    : renderSurveyPanel()}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
