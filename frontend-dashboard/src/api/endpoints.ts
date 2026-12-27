import { apiClient } from './client';
import type {
  LoginResponse, DashboardOverview,
  MenuRequest, GroupedMenuRequest, MenuRequestStatus,
  FoodRanking, FoodRatingRecord,
  FeedbackSummary, FeedbackRecord,
  NutritionReport, NutritionStats,
  DistributionSummary, SchoolDistribution, DistributionRecord,
  School, FoodOption, FoodItem, SchoolItem,
  SppgItem, SppgRegionSummary, SppgOption,
  RegisterSppgPayload, SppgApplication,
  UserItem, UserSummary, CreateUserPayload, UpdateUserPayload,
  PicAccountItem, CreatePicAccountPayload, UpdatePicAccountPayload,
  OmprengReportItem, OmprengReportSummary,
  IncidentItem, IncidentSummary,
  PaginatedResponse,
} from '@/types/api.types';

// ── Auth ─────────────────────────────────────────────────────
export const authApi = {
  login: (email: string, password: string) =>
    apiClient.post<{ success: boolean; data: LoginResponse }>('/auth/login', { email, password }),
  profile: () =>
    apiClient.get('/auth/profile'),
  sendRegisterOtp: (email: string) =>
    apiClient.post<{ success: boolean; message: string; data: { otp_token: string; email: string } }>(
      '/auth/register-sppg/send-otp',
      { email },
    ),
  verifyRegisterOtp: (email: string, code: string, otp_token: string) =>
    apiClient.post<{ success: boolean; message: string; data: { verified_token: string; email: string } }>(
      '/auth/register-sppg/verify-otp',
      { email, code, otp_token },
    ),
  registerSppg: (body: RegisterSppgPayload) =>
    apiClient.post<{ success: boolean; message: string }>('/auth/register-sppg', body),
};

// ── Verifikasi akun SPPG (khusus Super Admin) ────────────────
export const sppgVerificationApi = {
  list: (params?: { status?: string; search?: string; page?: number; limit?: number }) =>
    apiClient.get<{ success: boolean; data: PaginatedResponse<SppgApplication> }>('/sppg-verification', { params }),

  pendingCount: () =>
    apiClient.get<{ success: boolean; data: { count: number } }>('/sppg-verification/pending-count'),

  approve: (id: string) =>
    apiClient.patch<{ success: boolean; message: string }>(`/sppg-verification/${id}/approve`),

  reject: (id: string, reason: string) =>
    apiClient.patch<{ success: boolean; message: string }>(`/sppg-verification/${id}/reject`, { reason }),
};

// ── Dashboard ────────────────────────────────────────────────
export const dashboardApi = {
  overview: (params?: { startDate?: string; endDate?: string }) =>
    apiClient.get<{ success: boolean; data: DashboardOverview }>('/dashboard', { params }),
};

// ── Menu Requests ────────────────────────────────────────────
export const menuRequestsApi = {
  list: (params?: {
    status?: string; search?: string;
    startDate?: string; endDate?: string;
    page?: number; limit?: number;
  }) =>
    apiClient.get<{ success: boolean; data: PaginatedResponse<MenuRequest> }>('/menu-requests', { params }),

  grouped: () =>
    apiClient.get<{ success: boolean; data: GroupedMenuRequest[] }>('/menu-requests/grouped'),

  updateStatus: (id: string, status: MenuRequestStatus, adminNote?: string) =>
    apiClient.patch<{ success: boolean; data: MenuRequest }>(`/menu-requests/${id}/status`, {
      status, adminNote,
    }),

  bulkUpdateStatus: (menuName: string, status: MenuRequestStatus, adminNote?: string, onlyPending?: boolean) =>
    apiClient.patch<{ success: boolean; message: string; data: { updatedCount: number; menuName: string } }>(
      '/menu-requests/bulk-status',
      { menuName, status, adminNote, onlyPending },
    ),
};

// ── Food Ratings ─────────────────────────────────────────────
export const foodRatingsApi = {
  ranking: (params?: { startDate?: string; endDate?: string; limit?: number }) =>
    apiClient.get<{ success: boolean; data: FoodRanking[] }>('/food-ratings/ranking', { params }),

  list: (params?: {
    startDate?: string; endDate?: string;
    foodName?: string; page?: number; limit?: number;
  }) =>
    apiClient.get<{ success: boolean; data: PaginatedResponse<FoodRatingRecord> }>('/food-ratings', { params }),
};

// ── Food Feedbacks ────────────────────────────────────────────
export const foodFeedbacksApi = {
  summary: (params?: { startDate?: string; endDate?: string }) =>
    apiClient.get<{ success: boolean; data: FeedbackSummary }>('/food-feedbacks/summary', { params }),

  list: (params?: {
    startDate?: string; endDate?: string;
    foodName?: string; consumptionStatus?: string;
    page?: number; limit?: number;
  }) =>
    apiClient.get<{ success: boolean; data: PaginatedResponse<FeedbackRecord> }>('/food-feedbacks', { params }),
};

// ── Nutrition Reports ─────────────────────────────────────────
export const nutritionReportsApi = {
  stats: (params?: { startDate?: string; endDate?: string }) =>
    apiClient.get<{ success: boolean; data: NutritionStats }>('/nutrition-reports/stats', { params }),

  list: (params?: {
    startDate?: string; endDate?: string;
    akgTarget?: string; schoolLevel?: string;
    page?: number; limit?: number;
  }) =>
    apiClient.get<{ success: boolean; data: PaginatedResponse<NutritionReport> }>('/nutrition-reports', { params }),
};

// ── Distribusi MBG ke Sekolah ─────────────────────────────────
export const distributionApi = {
  summary: (params?: { startDate?: string; endDate?: string }) =>
    apiClient.get<{ success: boolean; data: DistributionSummary }>('/distribution/summary', { params }),

  perSchool: (params?: { startDate?: string; endDate?: string }) =>
    apiClient.get<{ success: boolean; data: SchoolDistribution[] }>('/distribution/per-school', { params }),

  timeline: (params?: {
    startDate?: string; endDate?: string; page?: number; limit?: number;
  }) =>
    apiClient.get<{ success: boolean; data: PaginatedResponse<DistributionRecord> }>('/distribution/timeline', { params }),

  // ── Helpers dropdown ─────────────────────────────────────────
  getSchools: () =>
    apiClient.get<{ success: boolean; data: School[] }>('/distribution/schools'),

  getFoods: () =>
    apiClient.get<{ success: boolean; data: FoodOption[] }>('/distribution/foods'),

  // ── CRUD ─────────────────────────────────────────────────────
  createSchedule: (body: {
    schoolId: string; date: string; sasaran?: string;
    items: { foodId: string; portionGram: number }[];
  }) =>
    apiClient.post<{ success: boolean; message: string; data: any }>('/distribution/schedule', body),

  updateSchedule: (id: string, body: {
    schoolId?: string; date?: string; sasaran?: string;
    items?: { foodId: string; portionGram: number }[];
  }) =>
    apiClient.put<{ success: boolean; message: string; data: any }>(`/distribution/schedule/${id}`, body),

  deleteSchedule: (id: string) =>
    apiClient.delete<{ success: boolean; message: string }>(`/distribution/schedule/${id}`),

  uploadMenuPhoto: (id: string, file: File) => {
    const fd = new FormData();
    fd.append('photo', file);
    return apiClient.post<{ success: boolean; message: string; data: { imageUrl: string } }>(
      `/distribution/schedule/${id}/photo`,
      fd,
      { headers: { 'Content-Type': 'multipart/form-data' } },
    );
  },
};

// ── Mesin Aturan AKG MBG ──────────────────────────────────────────────
export const akgApi = {
  targets: () =>
    apiClient.get<{ success: boolean; data: any[] }>('/akg/targets'),

  assessMenu: (body: {
    sasaran: string;
    jenisKelamin?: string;
    items: { foodId: string; portionGram: number }[];
  }) =>
    apiClient.post<{ success: boolean; data: any }>('/menus/assess', body),

  recommendMenu: (body: {
    sasaran: string;
    schoolId: string;
    tanggal?: string;
    limit?: number;
  }) =>
    apiClient.post<{ success: boolean; data: any[] }>('/menus/recommend', body),
};

// ── Makanan (Foods CRUD) ────────────────────────────────────────────
export const foodsApi = {
  categories: () =>
    apiClient.get<{ success: boolean; data: string[] }>('/foods/categories'),

  list: (params?: {
    category?: string; search?: string; isActive?: string; scope?: 'all' | 'sppg' | 'master'; page?: number; limit?: number;
  }) =>
    apiClient.get<{ success: boolean; data: PaginatedResponse<FoodItem> }>('/foods', { params }),

  findOne: (id: string) =>
    apiClient.get<{ success: boolean; data: FoodItem }>(`/foods/${id}`),

  create: (body: Partial<FoodItem> & { nutrition?: Record<string, number | string> }) =>
    apiClient.post<{ success: boolean; message: string; data: FoodItem }>('/foods', body),

  update: (id: string, body: Partial<FoodItem> & { nutrition?: Record<string, number | string> }) =>
    apiClient.put<{ success: boolean; message: string; data: FoodItem }>(`/foods/${id}`, body),

  toggle: (id: string) =>
    apiClient.patch<{ success: boolean; message: string; data: FoodItem }>(`/foods/${id}/toggle`),

  delete: (id: string) =>
    apiClient.delete<{ success: boolean; message: string }>(`/foods/${id}`),
};

// ── Lembaga: Sekolah & Posyandu (Schools CRUD) ───────────────
export const schoolsApi = {
  list: (params?: {
    search?: string; level?: string; type?: string; page?: number; limit?: number;
  }) =>
    apiClient.get<{ success: boolean; data: PaginatedResponse<SchoolItem> }>('/schools', { params }),

  create: (body: { name: string; level: string; address?: string; city?: string; sppgId?: string }) =>
    apiClient.post<{ success: boolean; message: string; data: SchoolItem }>('/schools', body),

  update: (id: string, body: { name?: string; level?: string; address?: string; city?: string; sppgId?: string | null }) =>
    apiClient.put<{ success: boolean; message: string; data: SchoolItem }>(`/schools/${id}`, body),

  delete: (id: string) =>
    apiClient.delete<{ success: boolean; message: string }>(`/schools/${id}`),
};

// ── Data Pengguna Mobile ─────────────────────────────────────
export const usersApi = {
  list: (params?: {
    search?: string; level?: string; gender?: string; allergy?: string;
    schoolId?: string; type?: string; page?: number; limit?: number;
  }) =>
    apiClient.get<{ success: boolean; data: PaginatedResponse<UserItem> }>('/users', { params }),

  summary: (type?: string) =>
    apiClient.get<{ success: boolean; data: UserSummary }>('/users/summary', { params: { type } }),

  create: (body: CreateUserPayload) =>
    apiClient.post<{ success: boolean; message: string; data: UserItem }>('/users', body),

  update: (id: string, body: UpdateUserPayload) =>
    apiClient.put<{ success: boolean; message: string; data: UserItem }>(`/users/${id}`, body),

  delete: (id: string) =>
    apiClient.delete<{ success: boolean; message: string }>(`/users/${id}`),
};

// ── Akun PIC Sekolah ──────────────────────────────────────────
export const picAccountsApi = {
  list: (params?: { search?: string; schoolId?: string; page?: number; limit?: number }) =>
    apiClient.get<{ success: boolean; data: PaginatedResponse<PicAccountItem> }>('/pic-accounts', { params }),

  create: (body: CreatePicAccountPayload) =>
    apiClient.post<{ success: boolean; message: string; data: PicAccountItem }>('/pic-accounts', body),

  update: (id: string, body: UpdatePicAccountPayload) =>
    apiClient.put<{ success: boolean; message: string; data: PicAccountItem }>(`/pic-accounts/${id}`, body),

  delete: (id: string) =>
    apiClient.delete<{ success: boolean; message: string }>(`/pic-accounts/${id}`),
};

// ── Laporan Ompreng ───────────────────────────────────────────
export const omprengReportsApi = {
  summary: (params?: {
    search?: string; status?: string; schoolId?: string; startDate?: string; endDate?: string;
  }) =>
    apiClient.get<{ success: boolean; data: OmprengReportSummary }>('/ompreng-reports/summary', { params }),

  list: (params?: {
    search?: string; status?: string; schoolId?: string;
    startDate?: string; endDate?: string; page?: number; limit?: number;
  }) =>
    apiClient.get<{ success: boolean; data: PaginatedResponse<OmprengReportItem> }>('/ompreng-reports', { params }),
};

// ── Laporan Insiden Keamanan Pangan ───────────────────────────────────
export const incidentsApi = {
  summary: (params?: { search?: string; status?: string; severity?: string }) =>
    apiClient.get<{ success: boolean; data: IncidentSummary }>('/incidents/summary', { params }),

  list: (params?: {
    search?: string; status?: string; severity?: string; page?: number; limit?: number;
  }) =>
    apiClient.get<{ success: boolean; data: PaginatedResponse<IncidentItem> }>('/incidents', { params }),

  updateStatus: (id: string, status: 'OPEN' | 'INVESTIGATING' | 'RESOLVED') =>
    apiClient.patch<{ success: boolean; message: string; data: IncidentItem }>(`/incidents/${id}/status`, { status }),
};

// ── SPPG (Wilayah SPPG) ──────────────────────────────────────────────
export const sppgApi = {
  list: (params?: {
    search?: string; provinsi?: string; kabupatenKota?: string;
    isActive?: string; page?: number; limit?: number;
  }) =>
    apiClient.get<{ success: boolean; data: PaginatedResponse<SppgItem> }>('/sppg', { params }),

  findOne: (id: string) =>
    apiClient.get<{ success: boolean; data: SppgItem }>(`/sppg/${id}`),

  /** Profil SPPG milik Admin SPPG yang sedang login */
  mine: () =>
    apiClient.get<{ success: boolean; message?: string; data: SppgItem }>('/sppg/me'),

  updateProfile: (id: string, body: {
    alamat?: string; penanggungjawab?: string; kontak?: string;
    kapasitasPorsi?: number; latitude?: number; longitude?: number;
  }) =>
    apiClient.patch<{ success: boolean; message: string; data: SppgItem }>(`/sppg/${id}/profile`, body),

  regionsSummary: () =>
    apiClient.get<{ success: boolean; data: SppgRegionSummary }>('/sppg/regions/summary'),

  provinsiDetail: (provinsi: string) =>
    apiClient.get<{ success: boolean; data: SppgItem[] }>(`/sppg/regions/${encodeURIComponent(provinsi)}`),

  create: (body: {
    nama: string; kode?: string; provinsi: string; kabupatenKota: string;
    kecamatan: string; kelurahanDesa: string; alamat?: string;
    latitude?: number; longitude?: number; isActive?: boolean;
  }) =>
    apiClient.post<{ success: boolean; message: string; data: SppgItem }>('/sppg', body),

  update: (id: string, body: Partial<{
    nama: string; kode: string; provinsi: string; kabupatenKota: string;
    kecamatan: string; kelurahanDesa: string; alamat: string;
    latitude: number; longitude: number; isActive: boolean;
  }>) =>
    apiClient.patch<{ success: boolean; message: string; data: SppgItem }>(`/sppg/${id}`, body),

  delete: (id: string) =>
    apiClient.delete<{ success: boolean; message: string }>(`/sppg/${id}`),
};