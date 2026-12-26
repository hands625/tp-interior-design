import {
  ACCESSORY_CATALOG,
  createDefaultAccessoriesState,
} from '@/lib/catalog-presets';
import type {
  AccessoriesState,
  AccessoryKey,
  DesignModule,
  HplItem,
  QuickEstimateItem,
} from '@/types/interior';

export interface ModuleRabRow {
  moduleId: string;
  label: string;
  variant?: string;
  dimensionsText: string;
  meters: number;
  unitLabel: 'm' | 'm²';
  hplCode: string;
  hplName: string;
  pricePerMeter: number;
  subtotal: number;
}

export interface AccessoryRabRow {
  key: AccessoryKey;
  label: string;
  unitLabel: string;
  qty: number;
  unitPrice: number;
  subtotal: number;
}

export interface RabSummary {
  moduleRows: ModuleRabRow[];
  totalModulesMeters: number;
  totalModulesCost: number;
  accessoryRows: AccessoryRabRow[];
  totalAccessoriesCost: number;
  grandTotal: number;
}

export function sanitizeAccessoriesState(
  raw: Partial<AccessoriesState> | null | undefined,
): AccessoriesState {
  const base = createDefaultAccessoriesState();
  if (!raw || typeof raw !== 'object') return base;

  for (const item of ACCESSORY_CATALOG) {
    const entry = raw[item.key];
    if (entry && typeof entry === 'object') {
      base[item.key] = {
        checked: Boolean(entry.checked),
        qty: Math.max(1, Math.round(Number(entry.qty) || 1)),
      };
    }
  }

  if (Array.isArray(raw.quick_items)) {
    const cleanedQuick: QuickEstimateItem[] = raw.quick_items
      .filter((q): q is QuickEstimateItem => Boolean(q && typeof q === 'object'))
      .map((q) => ({
        id: String(q.id || `quick-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`),
        name: String(q.name || 'Item Custom').trim().slice(0, 120) || 'Item Custom',
        lengthCm: Math.max(1, Math.round(Number(q.lengthCm) || 100)),
        hplId: String(q.hplId || ''),
      }));
    if (cleanedQuick.length > 0) {
      base.quick_items = cleanedQuick;
    }
  }

  return base;
}

export function calculateRabSummary(
  modules: DesignModule[],
  accessoriesInput: Partial<AccessoriesState> | null | undefined,
  hplCatalog: HplItem[],
): RabSummary {
  const hplById = new Map<string, HplItem>();
  for (const h of hplCatalog) {
    hplById.set(h.id, h);
  }
  const fallbackHpl = hplCatalog[0];

  const moduleRows: ModuleRabRow[] = (modules || []).map((mod) => {
    const hpl = hplById.get(mod.hplId) ?? fallbackHpl;
    const accentHpl =
      mod.accentHplId && mod.accentHplId !== mod.hplId
        ? hplById.get(mod.accentHplId)
        : undefined;
    const lengthCm = Math.max(1, Number(mod.length) || 0);
    const heightCm = Math.max(1, Number(mod.height) || 0);
    const isAreaBased = mod.type === 'wall_panel_kisi';
    const quantity = isAreaBased
      ? Number(((lengthCm / 100) * (heightCm / 100)).toFixed(2))
      : Number((lengthCm / 100).toFixed(2));
    const unitLabel: 'm' | 'm²' = isAreaBased ? 'm²' : 'm';
    const pricePerMeter = Number(hpl?.price_per_meter ?? 0);
    const subtotal = Math.round(quantity * pricePerMeter);

    const hplCode = accentHpl
      ? `${hpl?.code ?? '-'} / ${accentHpl.code}`
      : (hpl?.code ?? '-');
    const hplName = accentHpl
      ? `${hpl?.name ?? '-'} + Aksen ${accentHpl.name}`
      : (hpl?.name ?? 'Belum dipilih');

    return {
      moduleId: mod.id,
      label: mod.label,
      variant: mod.variant,
      dimensionsText: `${mod.length} × ${mod.width} × ${mod.height} cm`,
      meters: quantity,
      unitLabel,
      hplCode,
      hplName,
      pricePerMeter,
      subtotal,
    };
  });

  const accessories = sanitizeAccessoriesState(accessoriesInput);

  for (const qItem of accessories.quick_items ?? []) {
    const hpl = hplById.get(qItem.hplId) ?? fallbackHpl;
    const lengthCm = Math.max(1, Number(qItem.lengthCm) || 100);
    const meters = Number((lengthCm / 100).toFixed(2));
    const pricePerMeter = Number(hpl?.price_per_meter ?? 0);
    const subtotal = Math.round(meters * pricePerMeter);

    moduleRows.push({
      moduleId: qItem.id,
      label: qItem.name,
      variant: 'Hitung Cepat',
      dimensionsText: `P ${lengthCm} cm (Manual)`,
      meters,
      unitLabel: 'm',
      hplCode: hpl?.code ?? '-',
      hplName: hpl?.name ?? 'Belum dipilih',
      pricePerMeter,
      subtotal,
    });
  }

  const totalModulesMeters = Number(
    moduleRows.reduce((acc, row) => acc + row.meters, 0).toFixed(2),
  );
  const totalModulesCost = moduleRows.reduce((acc, row) => acc + row.subtotal, 0);

  const accessoryRows: AccessoryRabRow[] = ACCESSORY_CATALOG.filter(
    (item) => accessories[item.key]?.checked,
  ).map((item) => {
    const qty = Math.max(1, Math.round(Number(accessories[item.key]?.qty) || 1));
    return {
      key: item.key,
      label: item.label,
      unitLabel: item.unitLabel,
      qty,
      unitPrice: item.price,
      subtotal: qty * item.price,
    };
  });

  const totalAccessoriesCost = accessoryRows.reduce(
    (acc, row) => acc + row.subtotal,
    0,
  );

  return {
    moduleRows,
    totalModulesMeters,
    totalModulesCost,
    accessoryRows,
    totalAccessoriesCost,
    grandTotal: totalModulesCost + totalAccessoriesCost,
  };
}
