import { Prisma, PrismaClient } from '@prisma/client';

export const VALID_INSTITUTION_LEVELS = ['SD', 'SMP', 'SMA', 'SMK', 'Posyandu'] as const;

export interface SppgResolutionResult {
  ok: true;
  sppgId?: string;
}
export interface SppgResolutionError {
  ok: false;
  message: string;
}

/**
 * Resolusi SPPG berdasarkan sppg_code (utama) atau sppg_id (backward compat).
 */
export async function resolveSppgId(
  prisma: PrismaClient,
  params: { sppg_code?: unknown; sppg_id?: unknown },
): Promise<SppgResolutionResult | SppgResolutionError> {
  const { sppg_code, sppg_id } = params;

  if (sppg_code) {
    const kode = String(sppg_code).trim().toUpperCase();
    const sppg = await prisma.sppg.findFirst({
      where: {
        kode: { equals: kode, mode: 'insensitive' },
        verificationStatus: 'APPROVED',
        operationalStatus: 'ACTIVE',
        isActive: true,
      },
      select: { id: true },
    });
    if (!sppg) {
      return { ok: false, message: 'Kode SPPG tidak ditemukan atau belum aktif' };
    }
    return { ok: true, sppgId: sppg.id };
  }

  if (sppg_id) {
    const sppg = await prisma.sppg.findUnique({ where: { id: String(sppg_id) } });
    if (!sppg) {
      return { ok: false, message: 'SPPG tidak ditemukan' };
    }
    if (!sppg.isActive) {
      return { ok: false, message: 'SPPG yang dipilih sudah tidak aktif' };
    }
    return { ok: true, sppgId: sppg.id };
  }

  return { ok: true, sppgId: undefined };
}

/**
 * Resolusi lembaga (sekolah/posyandu) di dalam transaksi Prisma:
 * mendukung pilihan school_id yang ada atau pembuatan/penautan new_institution.
 */
export async function resolveInstitutionInTx(
  tx: Prisma.TransactionClient,
  params: {
    school_id?: unknown;
    new_institution?: any;
    resolvedSppgId?: string;
  },
): Promise<{ schoolId?: string; schoolLevel?: string }> {
  let resolvedSchoolId: string | undefined = params.school_id
    ? String(params.school_id)
    : undefined;
  let schoolLevel: string | undefined;

  if (params.new_institution && params.resolvedSppgId) {
    const instName = String(params.new_institution.name ?? '').trim();
    const instLevel = String(params.new_institution.level ?? '').trim();
    const instCity = params.new_institution.city
      ? String(params.new_institution.city).trim()
      : undefined;

    if (!instName) {
      throw new Error('VALIDATION:Nama lembaga wajib diisi');
    }

    if (!(VALID_INSTITUTION_LEVELS as readonly string[]).includes(instLevel)) {
      throw new Error(
        `VALIDATION:Jenjang lembaga tidak valid. Pilihan: ${VALID_INSTITUTION_LEVELS.join(', ')}`,
      );
    }

    const existing = await tx.school.findFirst({
      where: {
        sppgId: params.resolvedSppgId,
        name: { equals: instName, mode: 'insensitive' },
      },
      select: { id: true, level: true },
    });

    if (existing) {
      resolvedSchoolId = existing.id;
      schoolLevel = existing.level;
    } else {
      const created = await tx.school.create({
        data: {
          name: instName,
          level: instLevel,
          city: instCity,
          sppgId: params.resolvedSppgId,
        },
        select: { id: true, level: true },
      });
      resolvedSchoolId = created.id;
      schoolLevel = created.level;
    }
  } else if (resolvedSchoolId) {
    const school = await tx.school.findUnique({ where: { id: resolvedSchoolId } });
    if (!school) {
      throw new Error('VALIDATION:Sekolah tidak ditemukan');
    }
    if (params.resolvedSppgId && school.sppgId && school.sppgId !== params.resolvedSppgId) {
      throw new Error('VALIDATION:Sekolah tidak terdaftar pada SPPG yang dipilih');
    }
    if (params.resolvedSppgId && !school.sppgId) {
      await tx.school.update({
        where: { id: resolvedSchoolId },
        data: { sppgId: params.resolvedSppgId },
      });
    }
    schoolLevel = school.level;
  }

  return { schoolId: resolvedSchoolId, schoolLevel };
}

/**
 * Menghitung kelengkapan profil pengguna mobile.
 */
export function isProfileComplete(user: {
  role?: string | null;
  gender?: string | null;
  age?: number | null;
  sppgId?: string | null;
  schoolId?: string | null;
  allergyFilled?: boolean | null;
}): boolean {
  if (user.role === 'SCHOOL_PIC') {
    return Boolean(user.schoolId);
  }
  return Boolean(
    user.gender &&
      user.age !== null &&
      user.age !== undefined &&
      user.sppgId &&
      user.schoolId &&
      user.allergyFilled === true,
  );
}

/**
 * Format respons data user standar (snake_case) untuk login, Google auth, dan complete profile.
 */
export function formatAuthUserResponse(user: {
  id: string;
  name: string;
  email: string;
  role?: string | null;
  class_: string | null;
  gender: string | null;
  age: number | null;
  schoolId: string | null;
  schoolLevel: string | null;
  profileImageUrl: string | null;
  sppgId: string | null;
  allergies: string[];
  allergyOther: string | null;
  allergyFilled: boolean;
  authProvider?: string | null;
  createdAt?: Date;
  school?: { name: string } | null;
  sppg?: { nama: string; provinsi: string; kabupatenKota: string } | null;
}) {
  const profileComplete = isProfileComplete(user);
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role ?? 'student',
    school_id: user.schoolId,
    school_name: user.school?.name ?? null,
    class: user.class_,
    gender: user.gender,
    age: user.age,
    profile_image_url: user.profileImageUrl,
    school_level: user.schoolLevel,
    sppg_id: user.sppgId,
    sppg_name: user.sppg?.nama ?? null,
    provinsi: user.sppg?.provinsi ?? null,
    kabupaten_kota: user.sppg?.kabupatenKota ?? null,
    allergies: user.allergies,
    allergy_other: user.allergyOther,
    allergy_filled: user.allergyFilled,
    auth_provider: user.authProvider ?? 'local',
    profile_complete: profileComplete,
    ...(user.createdAt ? { created_at: user.createdAt.toISOString() } : {}),
  };
}
