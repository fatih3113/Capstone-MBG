// File ini menyimpan seluruh endpoint URL API backend dan konfigurasi dasar koneksi jaringan.

// ApiConstants: tempat terpusat untuk mendefinisikan rute endpoint agar pemanggilan API konsisten di seluruh aplikasi.
class ApiConstants {
  ApiConstants._();

  // ── Base URL ────────────────────────────────────────────────────────────────
  // Pakai USB + ADB reverse port forwarding:
  //   Jalankan sekali di terminal PC:
  //   > adb reverse tcp:3000 tcp:3000
  //   Setelah itu, 'localhost:3000' di device = backend di PC kamu.
  //
  // Kalau TANPA ADB (Wi-Fi biasa), ganti ke IP Wi-Fi PC:
  //   return 'http://192.168.0.113:$_port';
  static const String _port = '3000';

  // URL server backend production bisa disuntikkan saat build/run:
  //   flutter build apk --release --dart-define=API_BASE_URL=https://nama-space.hf.space
  static const String _envBaseUrl = String.fromEnvironment('API_BASE_URL');

  // baseUrl: getter alamat server utama backend, default ke localhost:3000 untuk pengujian lokal.
  static String get baseUrl {
    if (_envBaseUrl.isNotEmpty) {
      return _envBaseUrl.replaceFirst(RegExp(r'/+$'), '');
    }
    return 'http://localhost:$_port';
  }

  static const String apiVersion = '/api/v1';
  static String get apiBase => baseUrl + apiVersion;

  // Batas waktu timeout permintaan jaringan (dalam milidetik).
  static const int connectTimeout = 30000; // ms
  static const int receiveTimeout = 30000; // ms

  // Google Sign-In Web Client ID (disuntikkan via --dart-define=GOOGLE_SERVER_CLIENT_ID=...)
  static const String googleServerClientId = String.fromEnvironment(
    'GOOGLE_SERVER_CLIENT_ID',
    defaultValue: '235706878949-o2hru4rkfnnv3k5d7n1q9uhd4e2qs0ku.apps.googleusercontent.com',
  );

  // Endpoint untuk autentikasi pengguna (login, daftar, reset password).
  static const String login = '/auth/login';
  static const String register = '/auth/register';
  static const String registerSendOtp = '/auth/register/send-otp';
  static const String registerVerifyOtp = '/auth/register/verify-otp';
  static const String authGoogle = '/auth/google';
  static const String authGoogleComplete = '/auth/google/complete';
  static const String logout = '/auth/logout';
  static const String refreshToken = '/auth/refresh-token';
  static const String forgotPassword = '/auth/forgot-password';
  static const String resetPassword = '/auth/reset-password';
  static const String verifyRegister = '/auth/verify-register';

  // Endpoint manajemen profil pengguna.
  static const String users = '/users';
  static const String userProfile = '/users/profile';
  static const String updateProfile = '/users/profile/update';
  static const String uploadProfilePhoto = '/users/profile/photo';

  // Endpoint data makanan dan pencarian.
  static const String foods = '/foods';
  static const String foodDetail = '/foods/{id}';
  static const String foodSearch = '/foods/search';
  static const String foodCategories = '/foods/categories';

  // Endpoint rekap dan rekomendasi gizi harian/mingguan.
  static const String nutrition = '/nutrition';
  static const String nutritionByFood = '/nutrition/food/{foodId}';

  // Endpoint jadwal dan menu program MBG per sekolah.
  static const String mbgMenu = '/mbg-menu';
  static const String mbgMenuToday = '/mbg-menu/today';
  static const String mbgMenuByDate = '/mbg-menu/date/{date}';
  static const String mbgMenuBySchool = '/mbg-menu/school/{schoolId}';

  // Endpoint daftar sekolah terdaftar.
  static const String schools = '/schools';

  // Endpoint unggah media/gambar ke penyimpanan cloud.
  static const String uploadImage = '/storage/upload';

  // Endpoint laporan dari siswa (request menu, rating rasa, saran makanan).
  static const String menuRequests = '/reports/menu-requests';
  static const String menuRequestsMy = '/reports/menu-requests/my';
  static const String menuRequestsGrouped = '/reports/menu-requests/grouped';
  static const String foodRatings = '/reports/food-ratings';
  static const String foodRatingsMy = '/reports/food-ratings/my';
  static const String foodRatingsRanking = '/reports/food-ratings/ranking';
  static const String foodFeedbacks = '/reports/food-feedbacks';
  static const String foodFeedbacksMy = '/reports/food-feedbacks/my';

  // Endpoint khusus dashboard admin untuk memantau laporan dan data MBG.
  static const String adminDashboard = '/admin/dashboard';
  static const String adminNutritionReports = '/admin/nutrition-reports';
  static const String adminMenuRequestsAll = '/reports/menu-requests';
  static const String adminMenuRequestStatus =
      '/reports/menu-requests/{id}/status';
  static const String adminFoodRatingsAll = '/reports/food-ratings';
  static const String adminFeedbacksAll = '/reports/food-feedbacks';
  static const String adminFeedbackSummary = '/reports/food-feedbacks/summary';

  // Endpoint informasi unit SPPG untuk registrasi pengguna.
  static const String sppg = '/sppg';
  static const String sppgRegions = '/sppg/regions';

  // Endpoint chatbot RAG seputar MBG & gizi.
  static const String chat = '/chat';

  // Endpoint khusus PIC Sekolah (catat ompreng datang/kembali, alergi, insiden).
  static const String picDashboard = '/pic/dashboard';
  static const String picOmpreng = '/pic/ompreng';
  static const String picOmprengReceive = '/pic/ompreng/receive';
  static const String picOmprengReturn = '/pic/ompreng/return';
  static const String picOmprengScan = '/pic/ompreng/scan';
  static const String picAllergies = '/pic/allergies';
  static const String picIncidents = '/pic/incidents';
}
