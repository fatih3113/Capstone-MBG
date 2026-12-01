import { Test, TestingModule } from '@nestjs/testing';
import { AkgService } from './akg.service';
import { PrismaService } from '../prisma/prisma.service';
import { findAkgTarget, AKG_TARGETS } from './akg.constants';
import { ForbiddenException, BadRequestException, NotFoundException } from '@nestjs/common';
import { ROLE_SPPG_ADMIN, ROLE_SUPER_ADMIN } from '../auth/roles';

describe('AkgService', () => {
  let service: AkgService;
  let mockPrisma: any;

  beforeEach(async () => {
    mockPrisma = {
      food: {
        findMany: jest.fn(),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AkgService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<AkgService>(AkgService);
  });

  describe('Tabel Acuan AKG (Permenkes 28/2019)', () => {
    it('harus memiliki tepat 17 baris acuan target sasaran', () => {
      expect(AKG_TARGETS.length).toBe(17);
    });

    it('harus memvalidasi rentang SMP laki-laki (AKG 2.400 kkal -> 720 - 840 kkal)', () => {
      const smpMale = findAkgTarget('smp_mts', 'laki-laki');
      expect(smpMale).toBeDefined();
      expect(smpMale?.harian.energiKkal).toBe(2400);
      expect(smpMale?.perMakan.energiMin).toBe(720.0);
      expect(smpMale?.perMakan.energiMax).toBe(840.0);
    });

    it('harus memvalidasi rentang SMA laki-laki (AKG 2.650 kkal -> 795 - 927.5 kkal)', () => {
      const smaMale = findAkgTarget('sma_smk', 'laki-laki');
      expect(smaMale).toBeDefined();
      expect(smaMale?.harian.energiKkal).toBe(2650);
      expect(smaMale?.perMakan.energiMin).toBe(795.0);
      expect(smaMale?.perMakan.energiMax).toBe(927.5);
    });
  });

  describe('Penilaian Menu MBG (assessMenu)', () => {
    it('harus menilai menu 820 kkal untuk SMA laki-laki sebagai dalam_rentang (795-927.5 kkal)', async () => {
      // Mock makanan bernutrisi total 820 kkal
      mockPrisma.food.findMany.mockResolvedValue([
        {
          id: 'food-nasi',
          name: 'Nasi Putih',
          sppgId: null, // master
          nutrition: {
            calories: 200, // per 100g
            protein: 4,
            fat: 0.5,
            carbs: 45,
            fiber: 2,
            calcium: 50,
            iron: 1,
          },
        },
        {
          id: 'food-ayam',
          name: 'Ayam Goreng',
          sppgId: null,
          nutrition: {
            calories: 310, // per 100g
            protein: 25,
            fat: 18,
            carbs: 5,
            fiber: 0.5,
            calcium: 40,
            iron: 1.5,
          },
        },
      ]);

      // Porsi: Nasi 250g (500 kkal) + Ayam 100g (310 kkal) + lainnya = 810 kkal (~820 kkal)
      const res = await service.assessMenu({
        sasaran: 'sma_smk',
        jenisKelamin: 'laki-laki',
        items: [
          { foodId: 'food-nasi', portionGram: 255 }, // 2.55 * 200 = 510 kkal
          { foodId: 'food-ayam', portionGram: 100 }, // 310 kkal -> total = 820 kkal
        ],
      });

      expect(res.totalGizi.energiKkal).toBe(820);
      expect(res.statusKriteria.energi.status).toBe('dalam_rentang');
      expect(res.disclaimer).toContain('30-35% AKG harian');
    });

    it('harus menilai menu 650 kkal untuk SMA laki-laki sebagai di_bawah (karena min 795 kkal)', async () => {
      mockPrisma.food.findMany.mockResolvedValue([
        {
          id: 'food-1',
          name: 'Menu Ringan',
          sppgId: null,
          nutrition: {
            calories: 130, // 500g -> 650 kkal
            protein: 5,
            fat: 4,
            carbs: 20,
            fiber: 3,
            calcium: 100,
            iron: 1,
          },
        },
      ]);

      const res = await service.assessMenu({
        sasaran: 'sma_smk',
        jenisKelamin: 'laki-laki',
        items: [{ foodId: 'food-1', portionGram: 500 }],
      });

      expect(res.totalGizi.energiKkal).toBe(650);
      expect(res.statusKriteria.energi.status).toBe('di_bawah');
    });

    it('harus menangani data gizi belum lengkap tanpa menandai sebagai di_bawah', async () => {
      mockPrisma.food.findMany.mockResolvedValue([
        {
          id: 'food-incomplete',
          name: 'Makanan Tanpa Data Mikro',
          sppgId: null,
          nutrition: {
            calories: 820,
            protein: 24,
            fat: 26,
            carbs: 125,
            fiber: null, // belum lengkap
            calcium: null, // belum lengkap
            iron: null, // belum lengkap
          },
        },
      ]);

      const res = await service.assessMenu({
        sasaran: 'sma_smk',
        jenisKelamin: 'laki-laki',
        items: [{ foodId: 'food-incomplete', portionGram: 100 }],
      });

      // Status serat, kalsium, besi harus 'belum_dapat_dinilai' bukan 'di_bawah'
      expect(res.statusKriteria.serat.status).toBe('belum_dapat_dinilai');
      expect(res.statusKriteria.kalsium.status).toBe('belum_dapat_dinilai');
      expect(res.statusKriteria.besi.status).toBe('belum_dapat_dinilai');
      expect(res.warnings.length).toBeGreaterThan(0);
      expect(res.statusKriteria.energi.status).toBe('dalam_rentang');
    });

    it('harus tetap berjalan normal dan menampilkan status aturan jika ML service mati', async () => {
      mockPrisma.food.findMany.mockResolvedValue([
        {
          id: 'food-test',
          name: 'Menu Uji',
          sppgId: null,
          nutrition: {
            calories: 800,
            protein: 25,
            fat: 26,
            carbs: 125,
            fiber: 12,
            calcium: 400,
            iron: 5,
          },
        },
      ]);

      // ML service akan gagal/timeout karena tidak ada server aktif di port 8000 saat test
      const res = await service.assessMenu({
        sasaran: 'sma_smk',
        jenisKelamin: 'laki-laki',
        items: [{ foodId: 'food-test', portionGram: 100 }],
      });

      expect(res.statusKriteria.energi.status).toBe('dalam_rentang');
      expect(res.hasilMl?.statusEnergiPembanding).toBe('Model tidak tersedia');
      expect(res.hasilMl?.isModelAvailable).toBe(false);
    });

    it('harus menolak makanan milik SPPG lain jika diakses oleh SPPG Admin berbeda', async () => {
      mockPrisma.food.findMany.mockResolvedValue([
        {
          id: 'food-other-sppg',
          name: 'Menu SPPG Lain',
          sppgId: 'sppg-xyz',
          nutrition: {
            calories: 200,
            protein: 10,
            fat: 5,
            carbs: 30,
            fiber: 2,
            calcium: 50,
            iron: 1,
          },
        },
      ]);

      const user: any = {
        userId: 'u1',
        role: ROLE_SPPG_ADMIN,
        sppgId: 'sppg-my-own',
      };

      await expect(
        service.assessMenu(
          {
            sasaran: 'smp_mts',
            jenisKelamin: 'laki-laki',
            items: [{ foodId: 'food-other-sppg', portionGram: 100 }],
          },
          user,
        ),
      ).rejects.toThrow(ForbiddenException);
    });
  });
});
