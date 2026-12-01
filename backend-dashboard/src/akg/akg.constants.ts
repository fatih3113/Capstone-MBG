/**
 * Konstanta dan Tabel Acuan Angka Kecukupan Gizi (AKG) Program MBG
 * Sumber rujukan resmi: Permenkes No. 28 Tahun 2019
 * Target MBG per makan dihitung sebesar 30% - 35% dari AKG harian.
 */

export const AKG_MEAL_RATIO = {
  MIN: 0.30,
  MAX: 0.35,
} as const;

export interface NutrientDaily {
  energiKkal: number;
  proteinG: number;
  lemakG: number;
  karbohidratG: number;
  seratG: number;
  kalsiumMg: number;
  besiMg: number;
}

export interface NutrientMealRange {
  energiMin: number;
  energiMax: number;
  proteinMin: number;
  proteinMax: number;
  lemakMin: number;
  lemakMax: number;
  karbohidratMin: number;
  karbohidratMax: number;
  seratMin: number;
  kalsiumMin: number;
  besiMin: number;
}

export interface AkgTargetRow {
  sasaranId: string;
  sasaranLabel: string;
  kelompok: 'utama' | 'tambahan';
  jenisKelamin: 'laki-laki' | 'perempuan';
  harian: NutrientDaily;
  perMakan: NutrientMealRange;
}

// 17 Baris Target Acuan AKG MBG Permenkes 28/2019
export const AKG_TARGETS: AkgTargetRow[] = [
  // 1. Balita Laki-laki
  {
    sasaranId: 'balita',
    sasaranLabel: 'Balita (1-3 th)',
    kelompok: 'tambahan',
    jenisKelamin: 'laki-laki',
    harian: {
      energiKkal: 1350,
      proteinG: 20,
      lemakG: 45,
      karbohidratG: 215,
      seratG: 19,
      kalsiumMg: 650,
      besiMg: 7,
    },
    perMakan: {
      energiMin: 405.0,
      energiMax: 472.5,
      proteinMin: 6.0,
      proteinMax: 7.0,
      lemakMin: 13.5,
      lemakMax: 15.7,
      karbohidratMin: 64.5,
      karbohidratMax: 75.2,
      seratMin: 5.7,
      kalsiumMin: 195.0,
      besiMin: 2.1,
    },
  },
  // 2. Balita Perempuan
  {
    sasaranId: 'balita',
    sasaranLabel: 'Balita (1-3 th)',
    kelompok: 'tambahan',
    jenisKelamin: 'perempuan',
    harian: {
      energiKkal: 1350,
      proteinG: 20,
      lemakG: 45,
      karbohidratG: 215,
      seratG: 19,
      kalsiumMg: 650,
      besiMg: 7,
    },
    perMakan: {
      energiMin: 405.0,
      energiMax: 472.5,
      proteinMin: 6.0,
      proteinMax: 7.0,
      lemakMin: 13.5,
      lemakMax: 15.7,
      karbohidratMin: 64.5,
      karbohidratMax: 75.2,
      seratMin: 5.7,
      kalsiumMin: 195.0,
      besiMin: 2.1,
    },
  },
  // 3. TK / PAUD Laki-laki
  {
    sasaranId: 'tk_paud',
    sasaranLabel: 'TK/PAUD (4-6 th)',
    kelompok: 'utama',
    jenisKelamin: 'laki-laki',
    harian: {
      energiKkal: 1400,
      proteinG: 25,
      lemakG: 50,
      karbohidratG: 220,
      seratG: 20,
      kalsiumMg: 1000,
      besiMg: 10,
    },
    perMakan: {
      energiMin: 420.0,
      energiMax: 490.0,
      proteinMin: 7.5,
      proteinMax: 8.8,
      lemakMin: 15.0,
      lemakMax: 17.5,
      karbohidratMin: 66.0,
      karbohidratMax: 77.0,
      seratMin: 6.0,
      kalsiumMin: 300.0,
      besiMin: 3.0,
    },
  },
  // 4. TK / PAUD Perempuan
  {
    sasaranId: 'tk_paud',
    sasaranLabel: 'TK/PAUD (4-6 th)',
    kelompok: 'utama',
    jenisKelamin: 'perempuan',
    harian: {
      energiKkal: 1400,
      proteinG: 25,
      lemakG: 50,
      karbohidratG: 220,
      seratG: 20,
      kalsiumMg: 1000,
      besiMg: 10,
    },
    perMakan: {
      energiMin: 420.0,
      energiMax: 490.0,
      proteinMin: 7.5,
      proteinMax: 8.8,
      lemakMin: 15.0,
      lemakMax: 17.5,
      karbohidratMin: 66.0,
      karbohidratMax: 77.0,
      seratMin: 6.0,
      kalsiumMin: 300.0,
      besiMin: 3.0,
    },
  },
  // 5. MI / SD Kelas 1-3 Laki-laki
  {
    sasaranId: 'sd_1_3',
    sasaranLabel: 'MI/SD Kelas 1-3',
    kelompok: 'utama',
    jenisKelamin: 'laki-laki',
    harian: {
      energiKkal: 1650,
      proteinG: 40,
      lemakG: 55,
      karbohidratG: 250,
      seratG: 23,
      kalsiumMg: 1000,
      besiMg: 10,
    },
    perMakan: {
      energiMin: 495.0,
      energiMax: 577.5,
      proteinMin: 12.0,
      proteinMax: 14.0,
      lemakMin: 16.5,
      lemakMax: 19.2,
      karbohidratMin: 75.0,
      karbohidratMax: 87.5,
      seratMin: 6.9,
      kalsiumMin: 300.0,
      besiMin: 3.0,
    },
  },
  // 6. MI / SD Kelas 1-3 Perempuan
  {
    sasaranId: 'sd_1_3',
    sasaranLabel: 'MI/SD Kelas 1-3',
    kelompok: 'utama',
    jenisKelamin: 'perempuan',
    harian: {
      energiKkal: 1650,
      proteinG: 40,
      lemakG: 55,
      karbohidratG: 250,
      seratG: 23,
      kalsiumMg: 1000,
      besiMg: 10,
    },
    perMakan: {
      energiMin: 495.0,
      energiMax: 577.5,
      proteinMin: 12.0,
      proteinMax: 14.0,
      lemakMin: 16.5,
      lemakMax: 19.2,
      karbohidratMin: 75.0,
      karbohidratMax: 87.5,
      seratMin: 6.9,
      kalsiumMin: 300.0,
      besiMin: 3.0,
    },
  },
  // 7. MI / SD Kelas 4-6 Laki-laki
  {
    sasaranId: 'sd_4_6',
    sasaranLabel: 'MI/SD Kelas 4-6',
    kelompok: 'utama',
    jenisKelamin: 'laki-laki',
    harian: {
      energiKkal: 2000,
      proteinG: 50,
      lemakG: 65,
      karbohidratG: 300,
      seratG: 28,
      kalsiumMg: 1200,
      besiMg: 8,
    },
    perMakan: {
      energiMin: 600.0,
      energiMax: 700.0,
      proteinMin: 15.0,
      proteinMax: 17.5,
      lemakMin: 19.5,
      lemakMax: 22.8,
      karbohidratMin: 90.0,
      karbohidratMax: 105.0,
      seratMin: 8.4,
      kalsiumMin: 360.0,
      besiMin: 2.4,
    },
  },
  // 8. MI / SD Kelas 4-6 Perempuan
  {
    sasaranId: 'sd_4_6',
    sasaranLabel: 'MI/SD Kelas 4-6',
    kelompok: 'utama',
    jenisKelamin: 'perempuan',
    harian: {
      energiKkal: 1900,
      proteinG: 55,
      lemakG: 65,
      karbohidratG: 280,
      seratG: 27,
      kalsiumMg: 1200,
      besiMg: 8,
    },
    perMakan: {
      energiMin: 570.0,
      energiMax: 665.0,
      proteinMin: 16.5,
      proteinMax: 19.2,
      lemakMin: 19.5,
      lemakMax: 22.8,
      karbohidratMin: 84.0,
      karbohidratMax: 98.0,
      seratMin: 8.1,
      kalsiumMin: 360.0,
      besiMin: 2.4,
    },
  },
  // 9. SMP / MTs Laki-laki
  {
    sasaranId: 'smp_mts',
    sasaranLabel: 'SMP/MTs',
    kelompok: 'utama',
    jenisKelamin: 'laki-laki',
    harian: {
      energiKkal: 2400,
      proteinG: 70,
      lemakG: 80,
      karbohidratG: 350,
      seratG: 34,
      kalsiumMg: 1200,
      besiMg: 11,
    },
    perMakan: {
      energiMin: 720.0,
      energiMax: 840.0,
      proteinMin: 21.0,
      proteinMax: 24.5,
      lemakMin: 24.0,
      lemakMax: 28.0,
      karbohidratMin: 105.0,
      karbohidratMax: 122.5,
      seratMin: 10.2,
      kalsiumMin: 360.0,
      besiMin: 3.3,
    },
  },
  // 10. SMP / MTs Perempuan
  {
    sasaranId: 'smp_mts',
    sasaranLabel: 'SMP/MTs',
    kelompok: 'utama',
    jenisKelamin: 'perempuan',
    harian: {
      energiKkal: 2050,
      proteinG: 65,
      lemakG: 70,
      karbohidratG: 300,
      seratG: 29,
      kalsiumMg: 1200,
      besiMg: 15,
    },
    perMakan: {
      energiMin: 615.0,
      energiMax: 717.5,
      proteinMin: 19.5,
      proteinMax: 22.8,
      lemakMin: 21.0,
      lemakMax: 24.5,
      karbohidratMin: 90.0,
      karbohidratMax: 105.0,
      seratMin: 8.7,
      kalsiumMin: 360.0,
      besiMin: 4.5,
    },
  },
  // 11. MA / SMA / SMK Laki-laki
  {
    sasaranId: 'sma_smk',
    sasaranLabel: 'MA/SMA/SMK',
    kelompok: 'utama',
    jenisKelamin: 'laki-laki',
    harian: {
      energiKkal: 2650,
      proteinG: 75,
      lemakG: 85,
      karbohidratG: 400,
      seratG: 37,
      kalsiumMg: 1200,
      besiMg: 11,
    },
    perMakan: {
      energiMin: 795.0,
      energiMax: 927.5,
      proteinMin: 22.5,
      proteinMax: 26.2,
      lemakMin: 25.5,
      lemakMax: 29.7,
      karbohidratMin: 120.0,
      karbohidratMax: 140.0,
      seratMin: 11.1,
      kalsiumMin: 360.0,
      besiMin: 3.3,
    },
  },
  // 12. MA / SMA / SMK Perempuan
  {
    sasaranId: 'sma_smk',
    sasaranLabel: 'MA/SMA/SMK',
    kelompok: 'utama',
    jenisKelamin: 'perempuan',
    harian: {
      energiKkal: 2100,
      proteinG: 65,
      lemakG: 70,
      karbohidratG: 300,
      seratG: 29,
      kalsiumMg: 1200,
      besiMg: 15,
    },
    perMakan: {
      energiMin: 630.0,
      energiMax: 735.0,
      proteinMin: 19.5,
      proteinMax: 22.8,
      lemakMin: 21.0,
      lemakMax: 24.5,
      karbohidratMin: 90.0,
      karbohidratMax: 105.0,
      seratMin: 8.7,
      kalsiumMin: 360.0,
      besiMin: 4.5,
    },
  },
  // 13. Ibu Hamil Trimester 1 (Perempuan)
  {
    sasaranId: 'ibu_hamil_t1',
    sasaranLabel: 'Ibu Hamil Trimester 1',
    kelompok: 'tambahan',
    jenisKelamin: 'perempuan',
    harian: {
      energiKkal: 2430,
      proteinG: 61,
      lemakG: 67.3,
      karbohidratG: 385,
      seratG: 35,
      kalsiumMg: 1200,
      besiMg: 18,
    },
    perMakan: {
      energiMin: 729.0,
      energiMax: 850.5,
      proteinMin: 18.3,
      proteinMax: 21.3,
      lemakMin: 20.2,
      lemakMax: 23.6,
      karbohidratMin: 115.5,
      karbohidratMax: 134.8,
      seratMin: 10.5,
      kalsiumMin: 360.0,
      besiMin: 5.4,
    },
  },
  // 14. Ibu Hamil Trimester 2 (Perempuan)
  {
    sasaranId: 'ibu_hamil_t2',
    sasaranLabel: 'Ibu Hamil Trimester 2',
    kelompok: 'tambahan',
    jenisKelamin: 'perempuan',
    harian: {
      energiKkal: 2550,
      proteinG: 70,
      lemakG: 67.3,
      karbohidratG: 400,
      seratG: 36,
      kalsiumMg: 1200,
      besiMg: 27,
    },
    perMakan: {
      energiMin: 765.0,
      energiMax: 892.5,
      proteinMin: 21.0,
      proteinMax: 24.5,
      lemakMin: 20.2,
      lemakMax: 23.6,
      karbohidratMin: 120.0,
      karbohidratMax: 140.0,
      seratMin: 10.8,
      kalsiumMin: 360.0,
      besiMin: 8.1,
    },
  },
  // 15. Ibu Hamil Trimester 3 (Perempuan)
  {
    sasaranId: 'ibu_hamil_t3',
    sasaranLabel: 'Ibu Hamil Trimester 3',
    kelompok: 'tambahan',
    jenisKelamin: 'perempuan',
    harian: {
      energiKkal: 2550,
      proteinG: 90,
      lemakG: 67.3,
      karbohidratG: 400,
      seratG: 36,
      kalsiumMg: 1200,
      besiMg: 27,
    },
    perMakan: {
      energiMin: 765.0,
      energiMax: 892.5,
      proteinMin: 27.0,
      proteinMax: 31.5,
      lemakMin: 20.2,
      lemakMax: 23.6,
      karbohidratMin: 120.0,
      karbohidratMax: 140.0,
      seratMin: 10.8,
      kalsiumMin: 360.0,
      besiMin: 8.1,
    },
  },
  // 16. Ibu Menyusui 0-6 Bulan (Perempuan)
  {
    sasaranId: 'ibu_menyusui_0_6',
    sasaranLabel: 'Ibu Menyusui 0-6 Bulan',
    kelompok: 'tambahan',
    jenisKelamin: 'perempuan',
    harian: {
      energiKkal: 2580,
      proteinG: 80,
      lemakG: 67.3,
      karbohidratG: 405,
      seratG: 37,
      kalsiumMg: 1200,
      besiMg: 18,
    },
    perMakan: {
      energiMin: 774.0,
      energiMax: 903.0,
      proteinMin: 24.0,
      proteinMax: 28.0,
      lemakMin: 20.2,
      lemakMax: 23.5,
      karbohidratMin: 121.5,
      karbohidratMax: 141.8,
      seratMin: 11.1,
      kalsiumMin: 360.0,
      besiMin: 5.4,
    },
  },
  // 17. Ibu Menyusui 7-12 Bulan (Perempuan)
  {
    sasaranId: 'ibu_menyusui_7_12',
    sasaranLabel: 'Ibu Menyusui 7-12 Bulan',
    kelompok: 'tambahan',
    jenisKelamin: 'perempuan',
    harian: {
      energiKkal: 2650,
      proteinG: 75,
      lemakG: 67.3,
      karbohidratG: 415,
      seratG: 38,
      kalsiumMg: 1200,
      besiMg: 18,
    },
    perMakan: {
      energiMin: 795.0,
      energiMax: 927.5,
      proteinMin: 22.5,
      proteinMax: 26.2,
      lemakMin: 20.2,
      lemakMax: 23.5,
      karbohidratMin: 124.5,
      karbohidratMax: 145.2,
      seratMin: 11.4,
      kalsiumMin: 360.0,
      besiMin: 5.4,
    },
  },
];

/**
 * Mencari target AKG berdasarkan sasaranId dan jenis kelamin.
 * Jika jenisKelamin tidak disertakan atau sasaran berlaku untuk dua jenis kelamin,
 * dapat mengembalikan entri pertama yang cocok atau laki-laki secara default.
 */
export function findAkgTarget(
  sasaranId: string,
  jenisKelamin?: 'laki-laki' | 'perempuan' | string,
): AkgTargetRow | undefined {
  const normSasaran = sasaranId.trim().toLowerCase();
  const normGender = (jenisKelamin ?? '').trim().toLowerCase();

  if (normGender) {
    const match = AKG_TARGETS.find(
      (t) => t.sasaranId === normSasaran && t.jenisKelamin === normGender,
    );
    if (match) return match;
  }

  // Jika tanpa gender atau belum ketemu, prioritaskan laki-laki lalu perempuan
  return (
    AKG_TARGETS.find((t) => t.sasaranId === normSasaran && t.jenisKelamin === 'laki-laki') ??
    AKG_TARGETS.find((t) => t.sasaranId === normSasaran)
  );
}

/**
 * Pemetaan jenjang sekolah / fasilitas ke sasaran default
 */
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
