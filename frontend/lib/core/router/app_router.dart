// Konfigurasi routing aplikasi menggunakan GoRouter: mendaftarkan seluruh path navigasi, alur autentikasi, layout navigasi bawah (ShellRoute), serta halaman error 404.
import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:provider/provider.dart';
import '../../data/models/food_model.dart';
import '../../providers/auth_provider.dart';
import '../../features/splash/splash_screen.dart';
import '../../features/auth/login_page.dart';
import '../../features/auth/register_page.dart';
import '../../features/auth/complete_profile_page.dart';
import '../../features/auth/forgot_password_page.dart';
import '../../features/main/main_page.dart';
import '../../features/home/home_page.dart';
import '../../features/mbg_menu/mbg_menu_page.dart';
import '../../features/mbg_menu/food_detail_page.dart';
import '../../features/profile/profile_page.dart';
import '../../features/profile/edit_profile_page.dart';
import '../../features/profile/settings_page.dart';
import '../../features/report/report_page.dart';
import '../../features/notifications/notification_page.dart';
import '../../features/chat/chatbot_page.dart';
import '../../features/pic/pic_home_page.dart';

// Kelas AppRouter: penyedia fungsi statis pembuat router aplikasi.
class AppRouter {
  // createRouter: mengembalikan objek GoRouter yang memetakan URL path ke halaman widget yang sesuai.
  static GoRouter createRouter(BuildContext context) {
    final authProvider = context.read<AuthProvider>();
    return GoRouter(
      initialLocation: '/',
      refreshListenable: authProvider,
      debugLogDiagnostics: true,
      redirect: (ctx, state) {
        final loc = state.matchedLocation;
        if (loc == '/' || authProvider.deferRedirect) return null;

        if (authProvider.isAuthenticated) {
          if (!authProvider.isProfileComplete && loc != '/complete-profile') {
            return '/complete-profile';
          }
          if (authProvider.isProfileComplete &&
              (loc == '/complete-profile' ||
                  loc == '/login' ||
                  loc == '/register')) {
            return authProvider.defaultHomeRoute;
          }
          if (authProvider.isSchoolPic && loc == '/home') {
            return '/pic';
          }
          if (!authProvider.isSchoolPic && loc == '/pic') {
            return '/home';
          }
        } else if (loc == '/complete-profile' || loc == '/pic') {
          return '/login';
        }
        return null;
      },
      routes: [
        // GoRoute: rute awal splash screen untuk inisialisasi sesi login dan data awal.
        GoRoute(
          path: '/',
          builder: (_, __) => const SplashScreen(),
        ),

        // GoRoute: kelompok rute autentikasi (login, pendaftaran akun baru, lengkapi data, dan lupa password).
        GoRoute(
          path: '/login',
          builder: (_, __) => const LoginPage(),
        ),
        GoRoute(
          path: '/register',
          builder: (_, __) => const RegisterPage(),
        ),
        GoRoute(
          path: '/complete-profile',
          builder: (_, __) => const CompleteProfilePage(),
        ),
        GoRoute(
          path: '/forgot-password',
          builder: (_, __) => const ForgotPasswordPage(),
        ),

        // ShellRoute: pembungkus halaman utama yang memiliki bilah navigasi bawah (BottomNavigationBar pada MainPage).
        ShellRoute(
          builder: (_, __, child) => MainPage(child: child),
          routes: [
            GoRoute(
              path: '/home',
              builder: (_, __) => const HomePage(),
            ),
            GoRoute(
              path: '/menu',
              builder: (_, __) => const MbgMenuPage(),
            ),
            GoRoute(
              path: '/notifications',
              builder: (_, __) => const NotificationPage(),
            ),
            GoRoute(
              path: '/report',
              builder: (_, __) => const ReportPage(),
            ),
            GoRoute(
              path: '/profile',
              builder: (_, __) => const ProfilePage(),
            ),
          ],
        ),

        // Rute mandiri (standalone routes): halaman yang tampil penuh tanpa bilah navigasi bawah.
        GoRoute(
          path: '/menu/food/:id',
          builder: (_, state) {
            final food = state.extra as FoodModel;
            return FoodDetailPage(food: food);
          },
        ),
        GoRoute(
          path: '/profile/edit',
          builder: (_, __) => const EditProfilePage(),
        ),
        GoRoute(
          path: '/settings',
          builder: (_, __) => const SettingsPage(),
        ),
        GoRoute(
          path: '/chat',
          builder: (_, __) => const ChatbotPage(),
        ),
        GoRoute(
          path: '/pic',
          builder: (_, __) => const PicHomePage(),
        ),
      ],

      // errorBuilder: halaman penampung saat ada URL atau rute yang tidak ditemukan (404 Not Found).
      errorBuilder: (context, state) => Scaffold(
        body: Center(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Text('404', style: TextStyle(fontSize: 48,
                fontWeight: FontWeight.bold)),
              const SizedBox(height: 8),
              Text('Halaman tidak ditemukan: ${state.uri}'),
              const SizedBox(height: 16),
              ElevatedButton(
                onPressed: () => context.go('/home'),
                child: const Text('Kembali ke Home'),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
