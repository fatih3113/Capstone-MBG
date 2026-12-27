// Semua tipe API response dari backend-dashboard

export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
}

export interface PaginatedResponse<T> {
  records: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

// Auth
export type DashboardRole = 'BGN_ADMIN' | 'SPPG_ADMIN' | 'admin';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: DashboardRole | string;
  sppgId?: string | null;
  sppgName?: string | null;
}

// ── Registrasi & verifikasi akun SPPG ─────────────────────────────
export interface RegisterSppgPayload {
  name: string;
  email: string;
  verifiedToken: string;
  password: string;
  sppgNama: string;
  provinsi: string;
  kabupatenKota: string;
  kecamatan: string;
  kelurahanDesa: string;
  alamat?: string;
  penanggungJawab: string;
  kontak: string;
  kapasitasPorsi?: number;
  is3t?: boolean;
}

export type AccountStatus = 'PENDING' | 'ACTIVE' | 'REJECTED';

export interface SppgApplication {
  id: string;
  name: string;
  email: string;
  accountStatus: AccountStatus;
  createdAt: string;
  sppg: {
    id: string;
    kode: string | null;
    nama: string;
    provinsi: string;
    kabupatenKota: string;
    kecamatan: string;
    kelurahanDesa: string;
    alamat: string | null;
    penanggungjawab: string | null;
    kontak: string | null;
    kapasitasPorsi: number | null;
    is3t: boolean;
    verificationStatus: string;
    rejectionReason: string | null;
    verifiedAt: string | null;
  } | null;
}

export interface LoginResponse {
  token: string;
  user: AuthUser;
}

// Dashboard
export interface DashboardSummary {
  totalMenuRequests: number;
  totalFoodRatings: number;
  totalFeedbacks: number;
  totalScans?: number;
  totalMenusScheduled?: number;
  menusMeetingTargetPct?: number;
  avgFoodRating: number | null;
}

export interface StatusCount { status: string; count: number; }
export interface FavoriteFood { foodName: string; avgRating?: number; voteCount: number; }

export interface RecentScan {
  id: string;
  scannedAt: string;
  akgTarget: string | null;
  user: { name: string; email: string; schoolLevel: string | null };
  nutrition: { calories: number; protein: number; carbs: number; fat: number };
  foods: string[];
}

export interface RecentMenu {
  id: string;
  date: string;
  dayName: string;
  school: { id: string; name: string; level: string; city: string | null };
  sasaran: string;
  sasaranLabel: string;
  nutrition: { calories: number; protein: number; carbs: number; fat: number };
  statusEnergi: 'di_bawah' | 'dalam_rentang' | 'di_atas';
  foods: string[];
}

export interface InstitutionStat {
  institutions: number;
  users: number;
  scans?: number;
  menus?: number;
}

export interface InstitutionSummary {
  sekolah: InstitutionStat;
  posyandu: InstitutionStat;
}

export interface DashboardOverview {
  summary: DashboardSummary;
  institutionSummary?: InstitutionSummary;
  menuRequestsByStatus: StatusCount[];
  consumptionSummary: StatusCount[];
  topFavorites: FavoriteFood[];
  recentScans?: RecentScan[];
  recentMenus?: RecentMenu[];
}

// Menu Requests
export interface MenuRequest {
  id: string;
  menuName: string;
  reason: string | null;
  status: string;
  adminNote: string | null;
  submittedAt: string;
  updatedAt: string;
  user: { name: string; email: string; schoolLevel: string | null; class_: string | null };
}

export type MenuRequestStatus = 'received' | 'reviewing' | 'considered' | 'approved' | 'rejected';

export interface GroupedMenuRequest {
  menuName: string;
  count: number;
  pendingCount?: number;
  reviewingCount?: number;
  consideredCount?: number;
  approvedCount?: number;
  rejectedCount?: number;
}

// Food Ratings
export interface FoodRanking {
  rank: number;
  foodName: string;
  avgRating: number;
  voteCount: number;
}

export interface FoodRatingRecord {
  id: string;
  foodName: string;
  rating: number;
  reason: string | null;
  ratedAt: string;
  user: { name: string; schoolLevel: string | null };
}

// Food Feedbacks
export interface FoodSentiment {
  foodName: string;
  avgSatisfaction: number | null;
  avgTaste: number | null;
  totalFeedbacks: number;
}

export interface LeftoverReport {
  foodName: string;
  reportCount: number;
  note: string;
}

export interface FeedbackSummary {
  consumptionDistribution: StatusCount[];
  foodSentiment: FoodSentiment[];
  mostLeftoverReported: LeftoverReport[];
}

export interface FeedbackRecord {
  id: string;
  foodName: string;
  tastRating: number | null;
  textureRating: number | null;
  aromaRating: number | null;
  portionRating: number | null;
  satisfactionRating: number | null;
  consumptionStatus: string | null;
  suggestion: string | null;
  submittedAt: string;
  user: { name: string; schoolLevel: string | null };
}

// Nutrition Reports (Laporan Gizi Menu MBG)
export interface NutritionReport {
  id: string;
  date: string;
  dayName: string;
  school: { id?: string; name: string; level: string; city: string | null };
  sasaran: string;
  sasaranLabel: string;
  targetPerMakan?: any;
  nutrition: {
    calories: number; protein: number; carbs: number; fat: number;
    fiber: number; calcium: number; iron: number;
  };
  statusEnergi: 'di_bawah' | 'dalam_rentang' | 'di_atas';
  kriteriaTerpenuhi: number;
  totalKriteria: number;
  isMemenuhiTarget: boolean;
  foods: { name: string; category: string; portionGram: number }[];
  disclaimer: string;
  // Legacy fields untuk backward compatibility
  scannedAt?: string;
  akgTarget?: string | null;
  user?: { name: string; email: string; schoolLevel: string | null; class_?: string | null };
  estimatedNutrition?: {
    calories: number; protein: number; carbs: number; fat: number; fiber: number;
  };
}

export interface NutritionStats {
  totalMenusScheduled?: number;
  menuMemenuhiTargetCount?: number;
  persentaseMemenuhiTarget?: number;
  totalScans?: number;
  avgCalories: number;
  avgProtein: number;
  avgCarbs: number;
  avgFat: number;
  disclaimer: string;
}

// ── Distribusi MBG ──────────────────────────────────────────────────────
export interface DistributionSummary {
  totalMenuSchedules: number;
  totalSchoolsCovered: number;
  totalFoodItems: number;
  dateRange: { earliest: string | null; latest: string | null };
}

export interface SchoolTopFood {
  name: string;
  category: string;
  count: number;
}

export interface SchoolDistribution {
  schoolId: string;
  schoolName: string;
  level: string;
  city: string | null;
  menuCount: number;
  recentDates: string[];
  topFoods: SchoolTopFood[];
}

export interface DistributionMenuItem {
  name: string;
  category: string;
  portionGram: number;
}

export interface DistributionRecord {
  id: string;
  date: string;
  dayName: string;
  sasaran?: string | null;
  imageUrl?: string | null;
  schoolId?: string;
  school: { id?: string; name: string; level: string; city: string | null };
  foods: DistributionMenuItem[];
  items?: { foodId: string; portionGram: number; food?: any }[];
}

export interface School {
  id: string; name: string; level: string;
  address: string | null; city: string | null;
}

export interface FoodOption {
  id: string; name: string; category: string;
  nutrition?: FoodNutrition | null;
}

// ── CRUD Makanan ──────────────────────────────────────────────────────
export interface FoodNutrition {
  id: string; foodId: string;
  calories: number; protein: number; carbs: number; fat: number; fiber: number;
  sugar: number; sodium: number; calcium: number; iron: number;
  vitaminC: number; vitaminA: number;
  portionGram: number; cookingMethod: string | null; dataSource: string;
}

export interface FoodItem {
  id: string; name: string; category: string;
  description: string | null; imageUrl: string | null; isActive: boolean;
  sppgId?: string | null;
  sppg?: { id: string; nama: string; kode?: string | null } | null;
  nutrition: FoodNutrition | null;
}

// ── Data Pengguna Mobile ───────────────────────────────────────────
export type InstitutionType = 'sekolah' | 'posyandu';

export interface UserItem {
  id: string; name: string; email: string;
  gender: 'L' | 'P' | null; age: number | null;
  className: string | null; schoolLevel: string | null;
  createdAt: string;
  allergies: string[]; allergyOther: string | null; allergyFilled: boolean;
  school: { id: string; name: string; level?: string } | null;
  sppg: { id: string; nama: string } | null;
}

export interface UserSummary {
  total: number; newThisMonth: number; withAllergy: number;
  withoutSchool: number; male: number; female: number;
}

export interface CreateUserPayload {
  name: string;
  email: string;
  password: string;
  gender?: 'L' | 'P';
  age?: number;
  className?: string;
  schoolLevel?: string;
  schoolId?: string;
  sppgId?: string;
  allergies?: string[];
  allergyOther?: string;
}

export interface UpdateUserPayload {
  name?: string;
  email?: string;
  password?: string;
  gender?: 'L' | 'P' | '';
  age?: number | null;
  className?: string;
  schoolLevel?: string;
  schoolId?: string | null;
  sppgId?: string | null;
  allergies?: string[];
  allergyOther?: string;
}

// ── Akun PIC Sekolah & Laporan Ompreng ────────────────────────────────
export interface PicAccountItem {
  id: string;
  name: string;
  email: string;
  accountStatus: 'ACTIVE' | 'PENDING' | 'REJECTED';
  schoolId: string | null;
  sppgId: string | null;
  createdAt: string;
  school: { id: string; name: string; level: string; city?: string | null } | null;
  sppg: { id: string; nama: string } | null;
}

export interface CreatePicAccountPayload {
  name: string;
  email: string;
  password: string;
  schoolId: string;
  sppgId?: string;
}

export interface UpdatePicAccountPayload {
  name?: string;
  email?: string;
  password?: string;
  schoolId?: string;
  accountStatus?: 'ACTIVE' | 'REJECTED';
}

export interface OmprengReportSummary {
  totalLogs: number;
  totalReceived: number;
  totalReturned: number;
  totalDamaged: number;
  totalMissing: number;
  returnRate: number;
}

export interface OmprengReportItem {
  id: string;
  schoolId: string;
  sppgId: string | null;
  picUserId: string;
  date: string;
  receivedCount: number;
  receivedAt: string | null;
  foodCondition: 'BAIK' | 'BERMASALAH';
  receivedNotes: string | null;
  returnedCount: number | null;
  damagedCount: number;
  missingCount: number;
  returnedAt: string | null;
  returnedNotes: string | null;
  status: 'RECEIVED' | 'RETURNED' | 'DISCREPANCY';
  school: { id: string; name: string; level: string; city: string | null } | null;
  sppg: { id: string; nama: string } | null;
  picUser: { id: string; name: string; email: string } | null;
}

// ── Insiden Keamanan Pangan ──────────────────────────────────────────
export interface IncidentSummary {
  total: number;
  open: number;
  investigating: number;
  resolved: number;
  totalAffected: number;
}

export interface IncidentItem {
  id: string;
  sppgId: string;
  schoolId: string | null;
  reportedBy: string;
  incidentDate: string;
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL' | string;
  affectedCount: number;
  description: string;
  status: 'OPEN' | 'INVESTIGATING' | 'RESOLVED' | string;
  resolvedAt: string | null;
  createdAt: string;
  school: { id: string; name: string; level: string; city: string | null } | null;
  sppg: { id: string; nama: string } | null;
  reporter: { id: string; name: string; email: string } | null;
}

// ── CRUD Sekolah / Lembaga ─────────────────────────────────────────
export interface SchoolItem {
  id: string; name: string; level: string;
  address: string | null; city: string | null;
  sppgId: string | null;
  sppg: { id: string; nama: string; provinsi: string; kabupatenKota: string } | null;
  _count: { mbgMenus: number };
}

// ── SPPG ─────────────────────────────────────────────────────────
export interface SppgItem {
  id: string;
  kode: string | null;
  nama: string;
  provinsi: string;
  kabupatenKota: string;
  kecamatan: string;
  kelurahanDesa: string;
  alamat: string | null;
  latitude: number | null;
  longitude: number | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  penanggungjawab?: string | null;
  kontak?: string | null;
  kapasitasPorsi?: number | null;
  is3t?: boolean;
  verificationStatus?: string;
  operationalStatus?: string;
  _count: { users: number; schools: number };
}

export interface SppgSummaryStats {
  totalSppg: number;
  totalProvinsi: number;
  totalKabupaten: number;
  totalSiswa: number;
}

export interface SppgListItem {
  id: string;
  kode: string | null;
  nama: string;
  kecamatan: string;
  kelurahanDesa: string;
  alamat: string | null;
  latitude: number | null;
  longitude: number | null;
  jumlahSekolah: number;
  jumlahSiswaTerdaftar: number;
  jumlahScan: number;
  rataRataRating: number | null;
  distribusiKonsumsi: Record<string, number>;
}

export interface SppgKecamatan {
  kecamatan: string;
  sppgList: SppgListItem[];
  jumlahSppg: number;
}

export interface SppgKabupaten {
  kabupatenKota: string;
  kecamatanList: SppgKecamatan[];
  jumlahSppg: number;
  jumlahSekolah: number;
  jumlahSiswaTerdaftar: number;
}

export interface SppgProvinsi {
  provinsi: string;
  kabupatenList: SppgKabupaten[];
  jumlahSppg: number;
  jumlahSekolah: number;
  jumlahSiswaTerdaftar: number;
}

export interface SppgRegionSummary {
  summary: SppgSummaryStats;
  wilayah: SppgProvinsi[];
}

export interface SppgOption {
  id: string;
  kode: string | null;
  nama: string;
  provinsi: string;
  kabupatenKota: string;
  kecamatan: string;
}

// ── Mesin Aturan AKG MBG ──────────────────────────────────────────────
export type AkgKriteriaStatus = 'di_bawah' | 'dalam_rentang' | 'di_atas' | 'terpenuhi' | 'belum_dapat_dinilai';

export interface NutrientAssessmentItem {
  nilai: number;
  min: number;
  max?: number;
  status: AkgKriteriaStatus;
  isComplete: boolean;
}

export interface MenuAssessmentResult {
  sasaran: string;
  sasaranLabel: string;
  jenisKelamin: 'laki-laki' | 'perempuan';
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
  jumlahKriteriaTerpenuhi: number;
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
    statusEnergi: AkgKriteriaStatus;
    kriteriaTerpenuhi: number;
  }>;
}

export interface AkgTargetRow {
  sasaranId: string;
  sasaranLabel: string;
  kelompok: 'utama' | 'tambahan';
  jenisKelamin: 'laki-laki' | 'perempuan';
  harian: any;
  perMakan: any;
}
