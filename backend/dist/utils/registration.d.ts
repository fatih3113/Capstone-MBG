import { Prisma, PrismaClient } from '@prisma/client';
export declare const VALID_INSTITUTION_LEVELS: readonly ["SD", "SMP", "SMA", "SMK", "Posyandu"];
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
export declare function resolveSppgId(prisma: PrismaClient, params: {
    sppg_code?: unknown;
    sppg_id?: unknown;
}): Promise<SppgResolutionResult | SppgResolutionError>;
/**
 * Resolusi lembaga (sekolah/posyandu) di dalam transaksi Prisma:
 * mendukung pilihan school_id yang ada atau pembuatan/penautan new_institution.
 */
export declare function resolveInstitutionInTx(tx: Prisma.TransactionClient, params: {
    school_id?: unknown;
    new_institution?: any;
    resolvedSppgId?: string;
}): Promise<{
    schoolId?: string;
    schoolLevel?: string;
}>;
/**
 * Menghitung kelengkapan profil pengguna mobile.
 */
export declare function isProfileComplete(user: {
    role?: string | null;
    gender?: string | null;
    age?: number | null;
    sppgId?: string | null;
    schoolId?: string | null;
    allergyFilled?: boolean | null;
}): boolean;
/**
 * Format respons data user standar (snake_case) untuk login, Google auth, dan complete profile.
 */
export declare function formatAuthUserResponse(user: {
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
    school?: {
        name: string;
    } | null;
    sppg?: {
        nama: string;
        provinsi: string;
        kabupatenKota: string;
    } | null;
}): {
    created_at?: string | undefined;
    id: string;
    name: string;
    email: string;
    role: string;
    school_id: string | null;
    school_name: string | null;
    class: string | null;
    gender: string | null;
    age: number | null;
    profile_image_url: string | null;
    school_level: string | null;
    sppg_id: string | null;
    sppg_name: string | null;
    provinsi: string | null;
    kabupaten_kota: string | null;
    allergies: string[];
    allergy_other: string | null;
    allergy_filled: boolean;
    auth_provider: string;
    profile_complete: boolean;
};
//# sourceMappingURL=registration.d.ts.map