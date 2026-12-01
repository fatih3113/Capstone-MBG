import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
  Logger,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuthUser, isSuperAdminRole } from '../auth/roles';
import {
  AKG_TARGETS,
  AkgTargetRow,
  findAkgTarget,
  AKG_MEAL_RATIO,
} from './akg.constants';
import { AssessMenuDto, RecommendMenuDto } from './dto/assess-menu.dto';

export type RangeStatus = 'di_bawah' | 'dalam_rentang' | 'di_atas' | 'belum_dapat_dinilai';
export type MinimumStatus = 'terpenuhi' | 'di_bawah' | 'belum_dapat_dinilai';

export interface NutrientAssessmentItem {
  nilai: number;
  min: number;
  max?: number;
  status: RangeStatus | MinimumStatus;
  isComplete: boolean;
}

export interface MenuAssessmentResult {
  sasaran: string;
  sasaranLabel: string;
  jenisKelamin: 'laki-laki' | 'perempuan';
  akgRasioMakan: typeof AKG_MEAL_RATIO;
  disclaimer: string;
  totalGizi: {
    energiKkal: number;
    proteinG: number;
    lemakG: number;
    karbohidratG: number;
    seratG: number;
    kalsiumMg: number;
    besiMg: number;
  };
  targetPerMakan: {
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
  };
  statusKriteria: {
    energi: NutrientAssessmentItem;
    protein: NutrientAssessmentItem;
    lemak: NutrientAssessmentItem;
    karbohidrat: NutrientAssessmentItem;
    serat: NutrientAssessmentItem;
    kalsium: NutrientAssessmentItem;
    besi: NutrientAssessmentItem;
  };
  jumlahKriteriaTerpenuhi: number; // 0 - 7
  totalKriteriaDinilai: number;
  isSemuaKriteriaTerpenuhi: boolean;
  warnings: string[];
  hasilMl?: {
    statusEnergiPembanding: string;
    isModelAvailable: boolean;
    selisihDenganAturan: boolean;
    keterangan: string;
    statusProteinPembanding?: string;
    statusLemakPembanding?: string;
    statusKarbohidratPembanding?: string;
    statusSeratPembanding?: string;
    statusKalsiumPembanding?: string;
    statusBesiPembanding?: string;
  };
  genderComparisons?: Array<{
    jenisKelamin: 'laki-laki' | 'perempuan';
    energiMin: number;
    energiMax: number;
    statusEnergi: RangeStatus;
    kriteriaTerpenuhi: number;
  }>;
}

@Injectable()
export class AkgService {
  private readonly logger = new Logger(AkgService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * Mengembalikan 17 baris acuan AKG resmi MBG Permenkes 28/2019
   */
  getTargets(): AkgTargetRow[] {
    return AKG_TARGETS;
  }

  /**
   * Menilai kandungan gizi menu terhadap target satu kali makan MBG (30-35% AKG Harian)
   */
  async assessMenu(dto: AssessMenuDto, user?: AuthUser): Promise<MenuAssessmentResult> {
    const { sasaran, jenisKelamin, items } = dto;

    if (!items || items.length === 0) {
      throw new BadRequestException('Menu harus memiliki minimal 1 item makanan.');
    }

    // 1. Dapatkan Target Acuan
    const target = findAkgTarget(sasaran, jenisKelamin);
    if (!target) {
      throw new NotFoundException(`Sasaran '${sasaran}' tidak ditemukan dalam acuan AKG.`);
    }

    // 2. Ambil data makanan beserta nutrisi dari database
    const foodIds = items.map((i) => i.foodId);
    const foods = await this.prisma.food.findMany({
      where: { id: { in: foodIds } },
      include: { nutrition: true },
    });

    // Map untuk lookup cepat
    const foodMap = new Map(foods.map((f) => [f.id, f]));
    const missingFood = foodIds.find((id) => !foodMap.has(id));
    if (missingFood) {
      throw new NotFoundException('Beberapa makanan tidak ditemukan di database.');
    }
    if (user && !isSuperAdminRole(user.role)) {
      for (const food of foods) {
        if (food.sppgId && food.sppgId !== user.sppgId) {
          throw new ForbiddenException(
            `Makanan '${food.name}' bukan milik SPPG Anda dan tidak dapat digunakan.`,
          );
        }
      }
    }

    // 4. Hitung akumulasi gizi: nilai_per_100g * porsi / 100
    let totalEnergi = 0;
    let totalProtein = 0;
    let totalLemak = 0;
    let totalKarbo = 0;
    let totalSerat = 0;
    let totalKalsium = 0;
    let totalBesi = 0;

    let hasIncompleteSerat = false;
    let hasIncompleteKalsium = false;
    let hasIncompleteBesi = false;

    const warnings: string[] = [];

    for (const item of items) {
      const food = foodMap.get(item.foodId);
      // Prioritaskan nilai gizi yang diinputkan langsung saat jadwal distribusi
      const nut = item.nutrition ? {
        calories: item.nutrition.calories ?? food?.nutrition?.calories ?? 0,
        protein: item.nutrition.protein ?? food?.nutrition?.protein ?? 0,
        fat: item.nutrition.fat ?? food?.nutrition?.fat ?? 0,
        carbs: item.nutrition.carbs ?? food?.nutrition?.carbs ?? 0,
        fiber: item.nutrition.fiber ?? food?.nutrition?.fiber ?? 0,
        calcium: item.nutrition.calcium ?? food?.nutrition?.calcium ?? 0,
        iron: item.nutrition.iron ?? food?.nutrition?.iron ?? 0,
      } : food?.nutrition;
      const factor = (item.portionGram || 100) / 100;

      if (!nut || (!item.nutrition && !food?.nutrition)) {
        warnings.push(`Makanan '${food?.name}' belum memiliki data gizi lengkap. Silakan lengkapi komponen gizinya.`);
        hasIncompleteSerat = true;
        hasIncompleteKalsium = true;
        hasIncompleteBesi = true;
        if (!nut) continue;
      }

      totalEnergi += (nut.calories || 0) * factor;
      totalProtein += (nut.protein || 0) * factor;
      totalLemak += (nut.fat || 0) * factor;
      totalKarbo += (nut.carbs || 0) * factor;

      // Pengecekan kelengkapan zat mikro / serat
      if (nut.fiber === null || nut.fiber === undefined) {
        hasIncompleteSerat = true;
      } else {
        totalSerat += nut.fiber * factor;
      }

      if (nut.calcium === null || nut.calcium === undefined) {
        hasIncompleteKalsium = true;
      } else {
        totalKalsium += nut.calcium * factor;
      }

      if (nut.iron === null || nut.iron === undefined) {
        hasIncompleteBesi = true;
      } else {
        totalBesi += nut.iron * factor;
      }
    }

    // Bulatkan hasil ke 1 desimal
    const round1 = (val: number) => Math.round(val * 10) / 10;
    const totals = {
      energiKkal: round1(totalEnergi),
      proteinG: round1(totalProtein),
      lemakG: round1(totalLemak),
      karbohidratG: round1(totalKarbo),
      seratG: round1(totalSerat),
      kalsiumMg: round1(totalKalsium),
      besiMg: round1(totalBesi),
    };

    // 5. Evaluasi Kriteria
    const tm = target.perMakan;

    const evalRange = (val: number, min: number, max: number): RangeStatus => {
      if (val < min) return 'di_bawah';
      if (val > max) return 'di_atas';
      return 'dalam_rentang';
    };

    const statusEnergi = evalRange(totals.energiKkal, tm.energiMin, tm.energiMax);
    const statusProtein = evalRange(totals.proteinG, tm.proteinMin, tm.proteinMax);
    const statusLemak = evalRange(totals.lemakG, tm.lemakMin, tm.lemakMax);
    const statusKarbo = evalRange(totals.karbohidratG, tm.karbohidratMin, tm.karbohidratMax);

    // Serat, Kalsium, Besi: terpenuhi jika >= min
    let statusSerat: MinimumStatus = 'terpenuhi';
    if (hasIncompleteSerat) {
      statusSerat = 'belum_dapat_dinilai';
      warnings.push('Data serat belum lengkap pada beberapa bahan makanan.');
    } else if (totals.seratG < tm.seratMin) {
      statusSerat = 'di_bawah';
    }

    let statusKalsium: MinimumStatus = 'terpenuhi';
    if (hasIncompleteKalsium) {
      statusKalsium = 'belum_dapat_dinilai';
      warnings.push('Data kalsium belum lengkap pada beberapa bahan makanan.');
    } else if (totals.kalsiumMg < tm.kalsiumMin) {
      statusKalsium = 'di_bawah';
    }

    let statusBesi: MinimumStatus = 'terpenuhi';
    if (hasIncompleteBesi) {
      statusBesi = 'belum_dapat_dinilai';
      warnings.push('Data zat besi belum lengkap pada beberapa bahan makanan.');
    } else if (totals.besiMg < tm.besiMin) {
      statusBesi = 'di_bawah';
    }

    // Hitung jumlah kriteria terpenuhi (hanya yang dinilai dan memenuhi rentang)
    let kriteriaTerpenuhi = 0;
    let kriteriaDinilai = 0;

    if (statusEnergi === 'dalam_rentang') kriteriaTerpenuhi++;
    kriteriaDinilai++;

    if (statusProtein === 'dalam_rentang') kriteriaTerpenuhi++;
    kriteriaDinilai++;

    if (statusLemak === 'dalam_rentang') kriteriaTerpenuhi++;
    kriteriaDinilai++;

    if (statusKarbo === 'dalam_rentang') kriteriaTerpenuhi++;
    kriteriaDinilai++;

    if (statusSerat !== 'belum_dapat_dinilai') {
      kriteriaDinilai++;
      if (statusSerat === 'terpenuhi') kriteriaTerpenuhi++;
    }

    if (statusKalsium !== 'belum_dapat_dinilai') {
      kriteriaDinilai++;
      if (statusKalsium === 'terpenuhi') kriteriaTerpenuhi++;
    }

    if (statusBesi !== 'belum_dapat_dinilai') {
      kriteriaDinilai++;
      if (statusBesi === 'terpenuhi') kriteriaTerpenuhi++;
    }

    // 6. Penilaian Pembanding Machine Learning (Timeout 2 Detik & Fallback Aman)
    let hasilMl: MenuAssessmentResult['hasilMl'] = {
      statusEnergiPembanding: 'Model tidak tersedia',
      isModelAvailable: false,
      selisihDenganAturan: false,
      keterangan: 'Layanan Machine Learning tidak aktif atau belum dihubungkan.',
    };

    try {
      const mlUrl = process.env.ML_SERVICE_URL || 'http://localhost:8000';
      const mlRes = await fetch(`${mlUrl}/predict-status`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sasaran: target.sasaranId,
          energi_kkal: totals.energiKkal,
          protein_g: totals.proteinG,
          lemak_g: totals.lemakG,
          karbohidrat_g: totals.karbohidratG,
          serat_g: totals.seratG ?? 0,
          kalsium_mg: totals.kalsiumMg ?? 0,
          besi_mg: totals.besiMg ?? 0,
        }),
        signal: AbortSignal.timeout(2000),
      });

      if (mlRes.ok) {
        const mlData = (await mlRes.json()) as any;
        if (mlData && mlData.model_available !== false && mlData.status_energi) {
          const mlStatus = mlData.status_energi; // 'di_bawah' | 'dalam_rentang' | 'di_atas' | 'belum_dapat_dinilai'
          const isDiff = mlStatus !== statusEnergi && mlStatus !== 'belum_dapat_dinilai';
          hasilMl = {
            statusEnergiPembanding: mlStatus,
            isModelAvailable: true,
            selisihDenganAturan: isDiff,
            keterangan: isDiff
              ? 'Penilaian ML berbeda dengan aturan resmi. Keputusan resmi tetap mengacu pada Aturan AKG.'
              : 'Penilaian ML sejalan dengan Aturan AKG resmi.',
            // Status semua zat gizi dari model baru
            statusProteinPembanding: mlData.status_protein,
            statusLemakPembanding: mlData.status_lemak,
            statusKarbohidratPembanding: mlData.status_karbohidrat,
            statusSeratPembanding: mlData.status_serat,
            statusKalsiumPembanding: mlData.status_kalsium,
            statusBesiPembanding: mlData.status_besi,
          };
        }
      }
    } catch (err: any) {
      this.logger.debug(`ML service offline or timeout: ${err?.message}`);
      hasilMl = {
        statusEnergiPembanding: 'Model tidak tersedia',
        isModelAvailable: false,
        selisihDenganAturan: false,
        keterangan: 'Model ML pembanding tidak tersedia. Evaluasi aturan AKG tetap valid.',
      };
    }

    // 7. Jika sasaran memiliki variasi laki-laki dan perempuan, sertakan perbandingan
    const relatedTargets = AKG_TARGETS.filter((t) => t.sasaranId === target.sasaranId);
    let genderComparisons: MenuAssessmentResult['genderComparisons'];
    if (relatedTargets.length > 1) {
      genderComparisons = relatedTargets.map((rt) => {
        const stEnergi = evalRange(totals.energiKkal, rt.perMakan.energiMin, rt.perMakan.energiMax);
        let count = 0;
        if (stEnergi === 'dalam_rentang') count++;
        if (evalRange(totals.proteinG, rt.perMakan.proteinMin, rt.perMakan.proteinMax) === 'dalam_rentang') count++;
        if (evalRange(totals.lemakG, rt.perMakan.lemakMin, rt.perMakan.lemakMax) === 'dalam_rentang') count++;
        if (evalRange(totals.karbohidratG, rt.perMakan.karbohidratMin, rt.perMakan.karbohidratMax) === 'dalam_rentang') count++;
        if (!hasIncompleteSerat && totals.seratG >= rt.perMakan.seratMin) count++;
        if (!hasIncompleteKalsium && totals.kalsiumMg >= rt.perMakan.kalsiumMin) count++;
        if (!hasIncompleteBesi && totals.besiMg >= rt.perMakan.besiMin) count++;
        return {
          jenisKelamin: rt.jenisKelamin,
          energiMin: rt.perMakan.energiMin,
          energiMax: rt.perMakan.energiMax,
          statusEnergi: stEnergi,
          kriteriaTerpenuhi: count,
        };
      });
    }

    return {
      sasaran: target.sasaranId,
      sasaranLabel: target.sasaranLabel,
      jenisKelamin: target.jenisKelamin,
      akgRasioMakan: AKG_MEAL_RATIO,
      disclaimer: 'Status berlaku untuk satu kali makan MBG (30-35% AKG harian), bukan kecukupan gizi seharian.',
      totalGizi: totals,
      targetPerMakan: tm,
      statusKriteria: {
        energi: {
          nilai: totals.energiKkal,
          min: tm.energiMin,
          max: tm.energiMax,
          status: statusEnergi,
          isComplete: true,
        },
        protein: {
          nilai: totals.proteinG,
          min: tm.proteinMin,
          max: tm.proteinMax,
          status: statusProtein,
          isComplete: true,
        },
        lemak: {
          nilai: totals.lemakG,
          min: tm.lemakMin,
          max: tm.lemakMax,
          status: statusLemak,
          isComplete: true,
        },
        karbohidrat: {
          nilai: totals.karbohidratG,
          min: tm.karbohidratMin,
          max: tm.karbohidratMax,
          status: statusKarbo,
          isComplete: true,
        },
        serat: {
          nilai: totals.seratG,
          min: tm.seratMin,
          status: statusSerat,
          isComplete: !hasIncompleteSerat,
        },
        kalsium: {
          nilai: totals.kalsiumMg,
          min: tm.kalsiumMin,
          status: statusKalsium,
          isComplete: !hasIncompleteKalsium,
        },
        besi: {
          nilai: totals.besiMg,
          min: tm.besiMin,
          status: statusBesi,
          isComplete: !hasIncompleteBesi,
        },
      },
      jumlahKriteriaTerpenuhi: kriteriaTerpenuhi,
      totalKriteriaDinilai: kriteriaDinilai,
      isSemuaKriteriaTerpenuhi: kriteriaTerpenuhi === 7,
      warnings: Array.from(new Set(warnings)),
      hasilMl,
      genderComparisons,
    };
  }

  /**
   * Rekomendasi Menu:
   * (1) Ambil makanan yang boleh diakses SPPG (milik SPPG + menu master MBG / sppgId null).
   * (2) Ambil riwayat sajian sekolah dalam beberapa hari terakhir dari MbgMenu untuk variasi.
   * (3) Ambil statistik feedback siswa (jumlah rating & feedback) untuk tingkat disukai.
   * (4) Delegasikan pembuatan kombinasi & ranking ke ml-service FastAPI.
   */
  async recommendMenu(dto: RecommendMenuDto, user?: AuthUser) {
    const isSuper = isSuperAdminRole(user?.role);
    const sppgId = user?.sppgId;

    // 1. Ambil makanan yang diizinkan untuk SPPG ini
    const foodWhere: any = { isActive: true };
    if (!isSuper && sppgId) {
      foodWhere.OR = [
        { sppgId: null }, // master menu
        { sppgId },       // SPPG sendiri
      ];
    }

    const foods = await this.prisma.food.findMany({
      where: foodWhere,
      include: { nutrition: true },
    });

    // 2. Ambil riwayat makanan yang disajikan baru-baru ini di sekolah
    let recentServedFoodIds: string[] = [];
    if (dto.schoolId) {
      const recentMenus = await this.prisma.mbgMenu.findMany({
        where: {
          schoolId: dto.schoolId,
          ...(dto.tanggal ? { date: { lte: new Date(dto.tanggal) } } : {}),
        },
        orderBy: { date: 'desc' },
        take: 3,
        include: { items: true },
      });
      for (const m of recentMenus) {
        for (const it of m.items) {
          recentServedFoodIds.push(it.foodId);
        }
      }
    }

    // 3. Hitung rata-rata rating dan jumlah feedback per makanan
    const ratings = await this.prisma.foodRating.groupBy({
      by: ['foodId'],
      _avg: { rating: true },
      _count: { id: true },
      where: { foodId: { not: null } },
    });
    const ratingMap = new Map<string, { avg: number; count: number }>();
    for (const r of ratings) {
      if (r.foodId) {
        ratingMap.set(r.foodId, {
          avg: r._avg.rating ?? 4.0,
          count: r._count.id,
        });
      }
    }

    const totalFeedbacksCount = await this.prisma.foodFeedback.count();

    // Siapkan list candidate foods
    const candidateFoods = foods.map((f) => {
      const nut = f.nutrition;
      const rInfo = ratingMap.get(f.id);
      return {
        food_id: f.id,
        food_name: f.name,
        category: f.category,
        portion_gram: nut?.portionGram ?? 100,
        calories: nut?.calories ?? 0,
        protein: nut?.protein ?? 0,
        fat: nut?.fat ?? 0,
        carbs: nut?.carbs ?? 0,
        fiber: nut?.fiber ?? 0,
        calcium: nut?.calcium ?? 0,
        iron: nut?.iron ?? 0,
        rating: rInfo ? +rInfo.avg.toFixed(2) : 4.0,
        favorite_count: rInfo?.count ?? 0,
      };
    });

    const mlServiceUrl = process.env.ML_SERVICE_URL || 'http://localhost:8000';

    try {
      const payload = {
        sasaran: dto.sasaran,
        available_foods: candidateFoods,
        recent_served_food_ids: recentServedFoodIds,
        total_feedbacks_count: totalFeedbacksCount,
        limit: dto.limit || 5,
      };

      const res = await fetch(`${mlServiceUrl}/recommend-menu`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(3000),
      });

      if (res.ok) {
        const json = await res.json();
        return {
          success: true,
          message: 'Saran menu MBG berhasil dihasilkan.',
          data: json.recommendations,
          feedbackStatusNote: json.feedback_status_note,
        };
      }
    } catch (err: any) {
      this.logger.warn(`Gagal memanggil ML Service /recommend-menu: ${err.message}`);
    }

    // Fallback lokal jika ML service tidak aktif / offline
    const fallbackRecs = this.generateFallbackRecommendations(candidateFoods, dto.sasaran, dto.limit || 5);

    return {
      success: true,
      message: 'Saran menu MBG (mode aturan fallback).',
      data: fallbackRecs,
      feedbackStatusNote: 'Layanan ML offline atau tidak merespons, saran dihasilkan via aturan gizi standar.',
    };
  }

  private generateFallbackRecommendations(candidateFoods: any[], sasaran: string, limit: number) {
    const karbos = candidateFoods.filter((f) => f.category === 'Karbohidrat');
    const lauks = candidateFoods.filter((f) => f.category.includes('Protein'));
    const sayurs = candidateFoods.filter((f) => f.category === 'Sayuran');
    const buahs = candidateFoods.filter((f) => f.category === 'Buah' || f.category === 'Minuman');

    const recs: any[] = [];
    let count = 0;

    for (const k of karbos) {
      for (const l of lauks) {
        for (const s of sayurs) {
          if (count >= limit) break;
          const b = buahs[count % (buahs.length || 1)];
          const items = [k, l, s, ...(b ? [b] : [])];
          const totCal = items.reduce((acc, it) => acc + (it.calories * it.portion_gram / 100), 0);
          const totProt = items.reduce((acc, it) => acc + (it.protein * it.portion_gram / 100), 0);
          const totFat = items.reduce((acc, it) => acc + (it.fat * it.portion_gram / 100), 0);
          const totCarb = items.reduce((acc, it) => acc + (it.carbs * it.portion_gram / 100), 0);

          recs.push({
            id: `rec_${count + 1}`,
            components: items.map((it) => ({
              food_id: it.food_id,
              food_name: it.food_name,
              category: it.category,
              portion_gram: it.portion_gram,
            })),
            total_nutrition: {
              calories: Math.round(totCal),
              protein: +totProt.toFixed(1),
              fat: +totFat.toFixed(1),
              carbs: +totCarb.toFixed(1),
            },
            status_aturan: totCal >= 680 && totCal <= 880 ? 'dalam_rentang' : (totCal < 680 ? 'di_bawah' : 'di_atas'),
            score: 8.5 - count * 0.2,
            reason: 'Kombinasi menu bergizi seimbang sesuai aturan gizi satu kali makan MBG.',
          });
          count++;
        }
      }
    }
    return recs;
  }
}
