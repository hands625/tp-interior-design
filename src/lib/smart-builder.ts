import { MODULE_PRESETS, type ModulePreset } from '@/lib/catalog-presets';
import { constrainAndSnapModule } from '@/lib/spatial';
import type { DesignModule, HplItem, RoomDimensions } from '@/types/interior';

export interface SmartBuildResult {
  modules: DesignModule[];
  summary: string;
}

const KEYWORD_RULES: Array<{
  keywords: string[];
  type: ModulePreset['type'];
}> = [
  { keywords: ['etalase tinggi', 'display tinggi', 'lemari kaca', 'apotek kaca'], type: 'etalase_tinggi_kaca' },
  { keywords: ['etalase', 'konter hp', 'counter hp', 'konter kaca', 'toko hp'], type: 'etalase_konter_kaca' },
  { keywords: ['backdrop', 'tv'], type: 'backdrop_tv_credenza' },
  { keywords: ['wall panel', 'wallpanel', 'fluted'], type: 'wall_panel_kisi' },
  { keywords: ['partisi', 'sekat'], type: 'partisi_kisi' },
  { keywords: ['bawah tangga', 'tangga'], type: 'kabinet_bawah_tangga' },
  { keywords: ['full plafon', 'top cabinet'], type: 'lemari_full_plafon' },
  { keywords: ['lemari arsip', 'arsip', 'dokumen', 'rekam medis'], type: 'lemari_arsip' },
  { keywords: ['lemari', 'wardrobe', 'pakaian'], type: 'lemari_pakaian' },
  { keywords: ['resepsionis', 'nurse station', 'kasir', 'receptionist'], type: 'meja_resepsionis' },
  { keywords: ['meeting', 'rapat'], type: 'meja_meeting' },
  { keywords: ['kubikel', 'staff', 'meja kerja'], type: 'meja_kubikel' },
  { keywords: ['rias', 'cermin'], type: 'meja_rias_gantung' },
  { keywords: ['nakas'], type: 'nakas_samping' },
  { keywords: ['dipan', 'tempat tidur', 'kasur', 'bed'], type: 'dipan_tidur' },
  { keywords: ['island', 'mini bar', 'minibar'], type: 'meja_island' },
  { keywords: ['kabinet gantung', 'kitchen atas', 'rak gantung'], type: 'kabinet_gantung' },
  { keywords: ['sudut', 'pojok'], type: 'kabinet_bawah_l' },
  { keywords: ['kulkas', 'oven', 'kabinet tinggi'], type: 'kabinet_tinggi' },
  { keywords: ['kitchen', 'kabinet bawah', 'dapur'], type: 'kabinet_bawah' },
  { keywords: ['rak display', 'rak toko', 'rak apotek'], type: 'rak_display' },
  { keywords: ['rak pajangan', 'lemari hias', 'pajangan'], type: 'rak_pajangan' },
  { keywords: ['meja tv', 'credenza'], type: 'meja_tv_panjang' },
  { keywords: ['meja kopi', 'coffee table', 'meja tamu'], type: 'meja_kopi' },
  { keywords: ['ambalan', 'rak melayang'], type: 'custom_ambalan' },
  { keywords: ['tiang', 'pilar'], type: 'custom_tiang' },
  { keywords: ['box', 'kotak', 'custom'], type: 'custom_box' },
];

function findBestHpl(textLower: string, catalog: HplItem[]): { primary: HplItem | undefined; accent: HplItem | undefined } {
  const findByTerms = (terms: string[]) =>
    catalog.find((item) => {
      const hay = `${item.name} ${item.category} ${item.brand} ${item.code}`.toLowerCase();
      return terms.some((t) => hay.includes(t));
    });

  let primary = catalog[0];
  let accent: HplItem | undefined;

  if (textLower.includes('marmer') || textLower.includes('marble') || textLower.includes('carrara')) {
    primary = findByTerms(['marble', 'carrara', 'marmer']) ?? primary;
  } else if (textLower.includes('walnut') || textLower.includes('gelap') || textLower.includes('dark')) {
    primary = findByTerms(['walnut', 'dark', 'nero']) ?? primary;
  } else if (textLower.includes('kayu') || textLower.includes('oak') || textLower.includes('wood') || textLower.includes('jati')) {
    primary = findByTerms(['oak', 'wood', 'teak', 'walnut']) ?? primary;
  } else if (textLower.includes('putih') || textLower.includes('white') || textLower.includes('gloss') || textLower.includes('ivory')) {
    primary = findByTerms(['white', 'putih', 'ivory', 'gloss']) ?? primary;
  }

  // Jika ada kombinasi dua kata motif (misal "marmer ... kayu" atau "kisi-kisi")
  if (textLower.includes('marmer') && (textLower.includes('kayu') || textLower.includes('oak') || textLower.includes('walnut'))) {
    accent = findByTerms(['oak', 'wood', 'walnut']) ?? primary;
  } else if (textLower.includes('putih') && (textLower.includes('kayu') || textLower.includes('oak'))) {
    accent = findByTerms(['white', 'putih', 'ivory']) ?? primary;
  }

  return { primary, accent };
}

function parseDimensionsFromText(textLower: string): number[] {
  // Tangkap pola seperti 240x220, 240 x 45 x 220, atau 240*220
  const dimMatch = textLower.match(/(\d{2,3})\s*[x×*]\s*(\d{2,3})(?:\s*[x×*]\s*(\d{2,3}))?/i);
  if (dimMatch) {
    const nums = [Number(dimMatch[1]), Number(dimMatch[2])];
    if (dimMatch[3]) nums.push(Number(dimMatch[3]));
    return nums.filter((n) => Number.isFinite(n) && n >= 2);
  }

  // Tangkap ukuran tunggal seperti "240cm" atau "200 cm"
  const singleMatch = textLower.match(/(\d{2,3})\s*cm\b/i);
  if (singleMatch) {
    return [Number(singleMatch[1])];
  }
  return [];
}

/**
 * Parser perintah teks cepat (client-side, tanpa API AI eksternal)
 * untuk langsung merakit 1 atau beberapa modul 3D sesuai kata kunci & ukuran.
 */
export function buildModulesFromPrompt(
  prompt: string,
  room: RoomDimensions,
  catalog: HplItem[],
): SmartBuildResult {
  const clean = prompt.trim();
  const lower = clean.toLowerCase();
  const presetMap = new Map(MODULE_PRESETS.map((p) => [p.type, p]));

  let matchedType: ModulePreset['type'] = 'custom_box';
  for (const rule of KEYWORD_RULES) {
    if (rule.keywords.some((kw) => lower.includes(kw))) {
      matchedType = rule.type;
      break;
    }
  }

  const preset = presetMap.get(matchedType) ?? MODULE_PRESETS[0];
  const dims = parseDimensionsFromText(lower);
  const { primary, accent } = findBestHpl(lower, catalog);

  let length = preset.defaultLength;
  let width = preset.defaultWidth;
  let height = preset.defaultHeight;

  if (dims.length === 1) {
    length = dims[0];
  } else if (dims.length === 2) {
    // Untuk meja rapat/kopi/dipan (horizontal), 2 angka = P x L; selainnya 2 angka = P x T
    if (
      matchedType === 'meja_meeting' ||
      matchedType === 'meja_kopi' ||
      matchedType === 'dipan_tidur' ||
      matchedType === 'kabinet_bawah_l'
    ) {
      length = dims[0];
      width = dims[1];
    } else {
      length = dims[0];
      height = dims[1];
    }
  } else if (dims.length >= 3) {
    length = dims[0];
    width = dims[1];
    height = dims[2];
  }

  const defaultHplId = primary?.id ?? catalog[0]?.id ?? '';
  const created: DesignModule[] = [];

  const mainModule = constrainAndSnapModule(
    {
      id: `mod-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      type: preset.type,
      label: preset.label,
      variant: 'Smart Builder',
      length,
      width,
      height,
      x: 0,
      y: preset.defaultElevation,
      z: -room.width / 2 + width / 2,
      rotationY: 0,
      hplId: defaultHplId,
      accentHplId: accent && accent.id !== defaultHplId ? accent.id : undefined,
    },
    room,
    true,
  );
  created.push(mainModule);

  // Jika pengguna menyebut "kisi-kisi" atau "fluted" bersamaan dengan backdrop/lemari/meja,
  // otomatis tambahkan aksen Wall Panel Kisi-Kisi di sampingnya!
  const asksFlutedCombo =
    (lower.includes('kisi') || lower.includes('fluted')) &&
    matchedType !== 'partisi_kisi' &&
    matchedType !== 'wall_panel_kisi';

  if (asksFlutedCombo) {
    const panelPreset = presetMap.get('wall_panel_kisi');
    const woodHpl =
      catalog.find((c) => `${c.name} ${c.category}`.toLowerCase().includes('wood') || c.name.toLowerCase().includes('oak')) ??
      accent ??
      primary;
    const panelWidthCm = Math.min(80, Math.max(40, Math.round(room.length - mainModule.length) / 2));
    if (panelPreset && panelWidthCm >= 30) {
      const sidePanel = constrainAndSnapModule(
        {
          id: `mod-${Date.now()}-${Math.random().toString(36).slice(2, 6)}-kisi`,
          type: 'wall_panel_kisi',
          label: 'Wall Panel Kisi-Kisi Aksen',
          variant: 'Smart Builder',
          length: panelWidthCm,
          width: 5,
          height: mainModule.height,
          x: mainModule.x + mainModule.length / 2 + panelWidthCm / 2,
          y: 0,
          z: -room.width / 2 + 3,
          rotationY: 0,
          hplId: woodHpl?.id ?? defaultHplId,
        },
        room,
        true,
      );
      created.push(sidePanel);
    }
  }

  return {
    modules: created,
    summary:
      created.length > 1
        ? `${mainModule.label} (${mainModule.length}×${mainModule.width}×${mainModule.height} cm) + Wall Panel Kisi-Kisi berhasil dirakit!`
        : `${mainModule.label} (${mainModule.length}×${mainModule.width}×${mainModule.height} cm) berhasil dirakit!`,
  };
}
