import type { FoodItem, FoodNutrition } from '@/types/api.types';
import type { DetectedFoodGroup, Roi } from '@/lib/imageProcessing';

export interface Preset {
  label: string;
  names: string[];
  grams: number[];
  rois: Roi[];
}

export const PRESETS: Record<string, Preset> = {
  grid4: {
    label: '4 sekat (2×2)',
    names: ['Nasi', 'Lauk', 'Sayur', 'Buah'],
    grams: [150, 50, 50, 50],
    rois: [
      { x: 0.06, y: 0.06, w: 0.43, h: 0.43 },
      { x: 0.51, y: 0.06, w: 0.43, h: 0.43 },
      { x: 0.06, y: 0.51, w: 0.43, h: 0.43 },
      { x: 0.51, y: 0.51, w: 0.43, h: 0.43 },
    ],
  },
  mbg5: {
    label: '5 sekat (3 atas + 2 bawah)',
    names: ['Sekat 1', 'Sekat 2', 'Sekat 3', 'Sekat 4', 'Sekat 5'],
    grams: [50, 50, 50, 150, 50],
    rois: [
      { x: 0.04, y: 0.07, w: 0.28, h: 0.41 },
      { x: 0.36, y: 0.07, w: 0.28, h: 0.41 },
      { x: 0.67, y: 0.07, w: 0.29, h: 0.41 },
      { x: 0.04, y: 0.51, w: 0.37, h: 0.42 },
      { x: 0.44, y: 0.51, w: 0.52, h: 0.42 },
    ],
  },
  big1: {
    label: '1 besar + 3 kecil',
    names: ['Nasi', 'Lauk', 'Sayur', 'Buah'],
    grams: [150, 50, 50, 50],
    rois: [
      { x: 0.04, y: 0.06, w: 0.46, h: 0.88 },
      { x: 0.52, y: 0.06, w: 0.44, h: 0.28 },
      { x: 0.52, y: 0.36, w: 0.44, h: 0.28 },
      { x: 0.52, y: 0.66, w: 0.44, h: 0.28 },
    ],
  },
};

export const SASARAN_OPTIONS = [
  { id: 'balita', label: 'Balita (1-3 th)' },
  { id: 'tk_paud', label: 'TK/PAUD (4-6 th)' },
  { id: 'sd_1_3', label: 'MI/SD Kelas 1-3' },
  { id: 'sd_4_6', label: 'MI/SD Kelas 4-6' },
  { id: 'smp_mts', label: 'SMP/MTs' },
  { id: 'sma_smk', label: 'MA/SMA/SMK' },
  { id: 'ibu_hamil_t1', label: 'Ibu Hamil Trimester 1' },
  { id: 'ibu_hamil_t2', label: 'Ibu Hamil Trimester 2' },
  { id: 'ibu_hamil_t3', label: 'Ibu Hamil Trimester 3' },
  { id: 'ibu_menyusui_0_6', label: 'Ibu Menyusui 0-6 Bulan' },
  { id: 'ibu_menyusui_7_12', label: 'Ibu Menyusui 7-12 Bulan' },
];

export const FULL_COVERAGE_DEFAULT = 0.85; // sekat penuh jarang menutupi 100% area (sudut membulat, tepi sekat)
export const EXACT_BAND_PCT = 2; // <= 2% dianggap tepat standar

export interface Compartment {
  id: string;
  label: string;
  roi: Roi;
  foodId: string;
  standardGram: number;
  manualOverride?: boolean;
}

export const DEFAULT_GRAMS_BY_GROUP: Record<DetectedFoodGroup, number> = {
  nasi: 150,
  lauk: 50,
  sayur: 50,
  buah: 50,
  kosong: 50,
};

const CATEGORY_TARGETS: Record<Exclude<DetectedFoodGroup, 'kosong'>, string[]> = {
  nasi: ['Karbohidrat'],
  sayur: ['Sayuran'],
  buah: ['Buah'],
  lauk: ['Protein Hewani', 'Protein Nabati'],
};

export function pickBestFoodForGroup(
  group: DetectedFoodGroup,
  foods: FoodItem[],
  usedFoodIds?: Set<string>,
): FoodItem | null {
  if (group === 'kosong' || foods.length === 0) return null;
  const targets = CATEGORY_TARGETS[group];
  const candidates = foods.filter((f) => targets.includes(f.category));
  if (candidates.length === 0) return null;

  // Prioritaskan makanan yang punya data gizi lengkap dan belum dipakai di sekat lain
  const sorted = [...candidates].sort((a, b) => {
    const aUnused = usedFoodIds && !usedFoodIds.has(a.id) ? 1 : 0;
    const bUnused = usedFoodIds && !usedFoodIds.has(b.id) ? 1 : 0;
    if (aUnused !== bUnused) return bUnused - aUnused;

    const aNutr = a.nutrition ? 1 : 0;
    const bNutr = b.nutrition ? 1 : 0;
    if (aNutr !== bNutr) return bNutr - aNutr;

    if (group === 'nasi') {
      const aRice = a.name.toLowerCase().includes('nasi') ? 1 : 0;
      const bRice = b.name.toLowerCase().includes('nasi') ? 1 : 0;
      if (aRice !== bRice) return bRice - aRice;
    }
    return a.name.localeCompare(b.name, 'id');
  });

  return sorted[0] ?? null;
}

export const buildCompartments = (key: string): Compartment[] =>
  PRESETS[key].rois.map((roi, i) => ({
    id: `${key}-${i}`,
    label: PRESETS[key].names[i],
    roi,
    foodId: '',
    standardGram: PRESETS[key].grams[i],
  }));

export type GapStatus = 'tepat' | 'mendekati' | 'kurang' | 'berlebih';

export interface MacroValues {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
}

export interface CompartmentEvaluation {
  comp: Compartment;
  coverage: number | null;
  predictedGram: number | null;
  countedGram: number | null;
  gramGap: number | null;
  devPct: number | null;
  withinGap: boolean;
  normalizedToStandard: boolean;
  gapStatus: GapStatus | null;
  predictedMacro: MacroValues | null;
  countedMacro: MacroValues | null;
  standardMacro: MacroValues | null;
}

const scaleMacro = (n: FoodNutrition, gram: number): MacroValues => {
  const factor = gram / 100;
  return {
    calories: (n.calories || 0) * factor,
    protein: (n.protein || 0) * factor,
    carbs: (n.carbs || 0) * factor,
    fat: (n.fat || 0) * factor,
  };
};

export function evaluateCompartment(params: {
  comp: Compartment;
  coverage: number | null;
  calibCoverage?: number;
  nutrition: FoodNutrition | null;
  tolerancePct: number;
  normalizeWithinGap: boolean;
}): CompartmentEvaluation {
  const { comp, coverage, calibCoverage, nutrition, tolerancePct, normalizeWithinGap } = params;
  const standardMacro = nutrition ? scaleMacro(nutrition, comp.standardGram) : null;

  if (coverage == null) {
    return {
      comp,
      coverage: null,
      predictedGram: null,
      countedGram: null,
      gramGap: null,
      devPct: null,
      withinGap: false,
      normalizedToStandard: false,
      gapStatus: null,
      predictedMacro: null,
      countedMacro: null,
      standardMacro,
    };
  }

  const refCov = calibCoverage ?? FULL_COVERAGE_DEFAULT;
  const fraction = Math.min(1.35, coverage / Math.max(0.05, refCov));
  const predictedGram = fraction * comp.standardGram;
  const gramGap = predictedGram - comp.standardGram;
  const devPct = comp.standardGram > 0 ? (gramGap / comp.standardGram) * 100 : 0;
  const absDev = Math.abs(devPct);
  const withinGap = absDev <= tolerancePct;

  const gapStatus: GapStatus =
    absDev <= Math.min(EXACT_BAND_PCT, tolerancePct)
      ? 'tepat'
      : withinGap
        ? 'mendekati'
        : devPct < 0
          ? 'kurang'
          : 'berlebih';

  const normalizedToStandard = normalizeWithinGap && withinGap;
  const countedGram = normalizedToStandard ? comp.standardGram : predictedGram;

  return {
    comp,
    coverage,
    predictedGram,
    countedGram,
    gramGap,
    devPct,
    withinGap,
    normalizedToStandard,
    gapStatus,
    predictedMacro: nutrition ? scaleMacro(nutrition, predictedGram) : null,
    countedMacro: nutrition ? scaleMacro(nutrition, countedGram) : null,
    standardMacro,
  };
}

export interface TraySummary {
  assessedCount: number;
  exactCount: number;
  nearCount: number;
  underCount: number;
  overCount: number;
  isLayak: boolean;
  predictedTotal: MacroValues;
  countedTotal: MacroValues;
  standardTotal: MacroValues;
  countedDeviationPct: number | null;
}

const emptyMacro = (): MacroValues => ({ calories: 0, protein: 0, carbs: 0, fat: 0 });

const addMacro = (acc: MacroValues, item: MacroValues | null) => {
  if (!item) return;
  acc.calories += item.calories;
  acc.protein += item.protein;
  acc.carbs += item.carbs;
  acc.fat += item.fat;
};

export function summarizeTray(rows: CompartmentEvaluation[]): TraySummary {
  const assessed = rows.filter((r) => r.gapStatus !== null);
  const exactCount = assessed.filter((r) => r.gapStatus === 'tepat').length;
  const nearCount = assessed.filter((r) => r.gapStatus === 'mendekati').length;
  const underCount = assessed.filter((r) => r.gapStatus === 'kurang').length;
  const overCount = assessed.filter((r) => r.gapStatus === 'berlebih').length;

  const predictedTotal = emptyMacro();
  const countedTotal = emptyMacro();
  const standardTotal = emptyMacro();

  rows.forEach((r) => {
    addMacro(predictedTotal, r.predictedMacro);
    addMacro(countedTotal, r.countedMacro);
    addMacro(standardTotal, r.standardMacro);
  });

  const countedDeviationPct =
    standardTotal.calories > 0
      ? ((countedTotal.calories - standardTotal.calories) / standardTotal.calories) * 100
      : null;

  return {
    assessedCount: assessed.length,
    exactCount,
    nearCount,
    underCount,
    overCount,
    isLayak: assessed.length > 0 && underCount === 0 && overCount === 0,
    predictedTotal,
    countedTotal,
    standardTotal,
    countedDeviationPct,
  };
}
