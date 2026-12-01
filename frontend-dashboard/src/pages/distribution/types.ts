import type { School, FoodOption } from '@/types/api.types';

export interface ItemNutrition {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  calcium: number;
  iron: number;
}

export interface FormItem {
  foodId: string;
  portionGram: number;
  nutrition?: ItemNutrition;
}

export interface ScheduleForm {
  schoolId: string;
  sasaran: string;
  date: string;
  items: FormItem[];
}

export const emptyNutrition = (): ItemNutrition => ({
  calories: 0,
  protein: 0,
  carbs: 0,
  fat: 0,
  fiber: 0,
  calcium: 0,
  iron: 0,
});

export const emptyScheduleForm = (): ScheduleForm => ({
  schoolId: '',
  sasaran: 'sd_1_3',
  date: '',
  items: [{ foodId: '', portionGram: 100 }],
});

export function defaultSasaranFromLevel(level?: string | null): string {
  if (!level) return 'sd_1_3';
  const l = level.trim().toUpperCase();
  if (l.includes('TK') || l.includes('PAUD')) return 'tk_paud';
  if (l === 'SD' || l.includes('MI')) return 'sd_1_3';
  if (l.includes('SMP') || l.includes('MTS')) return 'smp_mts';
  if (l.includes('SMA') || l.includes('SMK') || l.includes('MA')) return 'sma_smk';
  if (l.includes('POSYANDU') || l.includes('PUSKESMAS')) return 'balita';
  return 'sd_1_3';
}

export function fmtDate(d: string | null | undefined) {
  if (!d) return '—';
  return new Date(d).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
}

export const LEVEL_COLOR: Record<string, string> = {
  SD: 'badge--blue',
  SMP: 'badge--green',
  SMA: 'badge--yellow',
  SMK: 'badge--purple',
  Posyandu: 'badge--info',
};
