// Halaman Beranda (Home): ringkasan gizi menu MBG hari ini dari admin, pintasan fitur utama, menu MBG hari ini, dan panduan nutrisi.

import 'dart:async';
import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:provider/provider.dart';
import '../../core/theme/app_colors.dart';
import '../../core/theme/app_text_styles.dart';
import '../../providers/auth_provider.dart';
import '../../providers/menu_provider.dart';
import '../../data/models/mbg_menu_model.dart';
import '../../data/models/user_model.dart';
import '../../shared/widgets/user_avatar.dart';
import '../../shared/widgets/robot_mascot.dart';

class HomePage extends StatefulWidget {
  const HomePage({super.key});

  @override
  State<HomePage> createState() => _HomePageState();
}

class _HomePageState extends State<HomePage> {
  @override
  void initState() {
    super.initState();
    // Memuat data menu mingguan begitu frame pertama selesai dirender.
    WidgetsBinding.instance.addPostFrameCallback((_) => _loadData());
  }

  // Mengambil menu MBG mingguan dari backend.
  Future<void> _loadData() async {
    final auth = context.read<AuthProvider>();
    if (auth.user != null) {
      context.read<MenuProvider>().loadWeeklyMenu();
    }
  }

  // Menentukan sapaan dinamis (Pagi, Siang, Sore, Malam) berdasarkan jam perangkat.
  String _getGreeting() {
    final hour = DateTime.now().hour;
    if (hour < 11) return 'Selamat Pagi';
    if (hour < 15) return 'Selamat Siang';
    if (hour < 18) return 'Selamat Sore';
    return 'Selamat Malam';
  }

  @override
  Widget build(BuildContext context) {
    // context.watch: berlangganan data auth dan menu sehingga tampilan otomatis diperbarui saat data berubah.
    final auth = context.watch<AuthProvider>();
    final menu = context.watch<MenuProvider>();
    final todayMenu = menu.todayMenu;

    // Scaffold: kerangka layar beranda dengan warna latar belakang abu-abu terang standar aplikasi.
    return Scaffold(
      backgroundColor: AppColors.background,
      floatingActionButton: _RobotChatBubbleFab(
        onTap: () => context.push('/chat'),
      ),
      // RefreshIndicator: fitur tarik ke bawah (pull-to-refresh) untuk menyegarkan data menu.
      body: RefreshIndicator(
        onRefresh: _loadData,
        color: AppColors.primary,
        // CustomScrollView: menyatukan header melengkung dan daftar konten agar bisa digulir bersama dengan mulus.
        child: CustomScrollView(
          slivers: [
            // SliverToBoxAdapter: membungkus widget Container header gradasi agar pas berada di dalam CustomScrollView.
            SliverToBoxAdapter(
              child: _buildHeader(auth.userName, auth.user),
            ),

            // SliverPadding: memberi margin horizontal 20dp pada seluruh bagian isi beranda.
            SliverPadding(
              padding: const EdgeInsets.symmetric(horizontal: 20),
              // SliverList: menampilkan komponen-komponen beranda secara berurutan vertikal.
              sliver: SliverList(
                delegate: SliverChildListDelegate([
                  // Kartu ringkasan gizi menu MBG hari ini yang disiapkan oleh admin SPPG.
                  _buildNutritionSummary(todayMenu),
                  const SizedBox(height: 20),

                  // Bagian kisi tombol pintasan ke fitur-fitur penting (Menu MBG, Notifikasi, Laporan, Profil).
                  _buildSectionTitle('Fitur Utama'),
                  const SizedBox(height: 12),
                  _buildQuickActions(context),
                  const SizedBox(height: 20),

                  // Kartu pratinjau hidangan MBG yang dijadwalkan untuk hari ini.
                  _buildSectionTitle('Menu Hari Ini'),
                  const SizedBox(height: 12),
                  _buildTodayMenu(menu),
                  const SizedBox(height: 20),

                  // Bagian edukasi porsi gizi seimbang (Isi Piringku).
                  _buildSectionTitle('Panduan Makanan Bergizi'),
                  const SizedBox(height: 4),
                  const Text(
                    'Kelompok makanan penting untuk tubuh sehat',
                    style: AppTextStyles.bodySmall,
                  ),
                  const SizedBox(height: 12),
                  _buildNutritionGuide(),
                  const SizedBox(height: 24),
                ]),
              ),
            ),
          ],
        ),
      ),
    );
  }

  // Header atas berwarna gradasi hijau berisi ucapan salam, nama pengguna, dan tombol profil.
  Widget _buildHeader(String userName, UserModel? user) {
    return Container(
      padding: const EdgeInsets.fromLTRB(20, 60, 20, 24),
      decoration: const BoxDecoration(
        gradient: LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: AppColors.heroGradient,
        ),
        borderRadius: BorderRadius.only(
          bottomLeft: Radius.circular(28),
          bottomRight: Radius.circular(28),
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.center,
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      '${_getGreeting()},',
                      style: AppTextStyles.bodyLarge.copyWith(
                        color: Colors.white70),
                    ),
                    const SizedBox(height: 2),
                    Text(
                      '$userName 👋',
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: AppTextStyles.headlineMedium.copyWith(
                        color: Colors.white),
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 12),
              // UserAvatar: menampilkan foto profil pengguna (atau inisial) di header beranda, bisa diketuk untuk membuka halaman profil.
              UserAvatar(
                user: user,
                size: 44,
                isCircle: false,
                borderRadius: 14,
                customBorder: Border.all(color: Colors.white38, width: 1.5),
                onTap: () => context.go('/profile'),
              ),
            ],
          ),
          const SizedBox(height: 16),
          // Banner pengingat makan menu MBG bergaya semi transparan.
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
            decoration: BoxDecoration(
              color: Colors.white.withValues(alpha: 0.15),
              borderRadius: BorderRadius.circular(12),
            ),
            child: Row(
              children: [
                const Icon(Icons.restaurant_rounded,
                  color: Colors.white, size: 18),
                const SizedBox(width: 8),
                Text(
                  'Sudah makan menu MBG hari ini?',
                  style: AppTextStyles.bodyMedium.copyWith(color: Colors.white),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  // Kartu indikator ringkasan asupan 4 nutrisi makro menu MBG hari ini dari admin (Kalori, Protein, Karbohidrat, Lemak).
  Widget _buildNutritionSummary(MbgMenuModel? todayMenu) {
    double totalCalories = 0;
    double totalProtein = 0;
    double totalCarbs = 0;
    double totalFat = 0;

    if (todayMenu != null) {
      for (final item in todayMenu.items) {
        final nut = item.food.nutrition;
        final portion = item.portionGram;
        if (nut != null) {
          totalCalories += (nut.calories * portion / 100);
          totalProtein += (nut.protein * portion / 100);
          totalCarbs += (nut.carbs * portion / 100);
          totalFat += (nut.fat * portion / 100);
        }
      }
    }

    // Target satu kali makan MBG (30-35% AKG, referensi standar SMP/SMA: ~700-850 kkal)
    const targetCalories = 750.0;
    const targetProtein = 25.0;
    const targetCarbs = 105.0;
    const targetFat = 25.0;

    return Container(
      margin: const EdgeInsets.only(top: 20),
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(
        color: AppColors.white,
        borderRadius: BorderRadius.circular(18),
        border: Border.all(color: AppColors.cardBorder),
        boxShadow: [
          BoxShadow(
            color: Colors.black.withValues(alpha: 0.04),
            blurRadius: 12,
            offset: const Offset(0, 4),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              const Text('Gizi Menu MBG Hari Ini', style: AppTextStyles.titleMedium),
              GestureDetector(
                onTap: () => context.go('/menu'),
                child: Text('Lihat Menu',
                  style: AppTextStyles.labelSmall.copyWith(
                    color: AppColors.primary)),
              ),
            ],
          ),
          const SizedBox(height: 6),
          Text(
            'Target 1 kali makan MBG (30-35% AKG)',
            style: AppTextStyles.caption.copyWith(color: AppColors.textSecondary),
          ),
          const SizedBox(height: 14),
          // Row indikator lingkaran 4 nutrisi makro utama.
          Row(
            children: [
              _MiniNutritionBar(
                label: 'Kalori',
                value: totalCalories,
                target: targetCalories,
                unit: 'kcal',
                color: AppColors.calories,
              ),
              const SizedBox(width: 12),
              _MiniNutritionBar(
                label: 'Protein',
                value: totalProtein,
                target: targetProtein,
                unit: 'g',
                color: AppColors.protein,
              ),
              const SizedBox(width: 12),
              _MiniNutritionBar(
                label: 'Karbo',
                value: totalCarbs,
                target: targetCarbs,
                unit: 'g',
                color: AppColors.carbs,
              ),
              const SizedBox(width: 12),
              _MiniNutritionBar(
                label: 'Lemak',
                value: totalFat,
                target: targetFat,
                unit: 'g',
                color: AppColors.fat,
              ),
            ],
          ),
        ],
      ),
    );
  }

  // Label judul sub-bagian dengan tipografi tebal.
  Widget _buildSectionTitle(String title) {
    return Text(title, style: AppTextStyles.titleLarge);
  }

  // Kisi tombol menu cepat (Grid 2 kolom) untuk mengakses fitur utama aplikasi.
  Widget _buildQuickActions(BuildContext context) {
    final actions = [
      _QuickAction('Menu\nMBG', Icons.restaurant_menu_rounded,
        AppColors.primary, () => context.go('/menu')),
      _QuickAction('Notifikasi\nDistribusi', Icons.notifications_rounded,
        AppColors.info, () => context.go('/notifications')),
      _QuickAction('Laporan &\nMasukan', Icons.bar_chart_rounded,
        AppColors.secondary, () => context.go('/report')),
      _QuickAction('Profil\nPengguna', Icons.person_rounded,
        AppColors.success, () => context.go('/profile')),
    ];

    // GridView: menyusun 4 kartu aksi cepat dalam tata letak 2 kolom dengan tinggi tetap agar tidak overflow.
    return GridView(
      padding: EdgeInsets.zero,
      shrinkWrap: true,
      physics: const NeverScrollableScrollPhysics(),
      gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
        crossAxisCount: 2,
        crossAxisSpacing: 12,
        mainAxisSpacing: 12,
        mainAxisExtent: 140,
      ),
      children: actions.map((a) => _QuickActionCard(action: a)).toList(),
    );
  }

  // Menampilkan hidangan MBG hari ini dalam bentuk chip daftar makanan.
  Widget _buildTodayMenu(MenuProvider menu) {
    if (menu.isLoading) {
      return const Center(child: CircularProgressIndicator());
    }
    final todayMenu = menu.todayMenu;
    if (todayMenu == null) {
      return Container(
        padding: const EdgeInsets.all(16),
        decoration: BoxDecoration(
          color: AppColors.white,
          borderRadius: BorderRadius.circular(14),
          border: Border.all(color: AppColors.cardBorder),
        ),
        child: const Text('Menu hari ini belum tersedia'),
      );
    }

    // GestureDetector: membuka halaman Menu lengkap saat kartu menu hari ini ditekan.
    return GestureDetector(
      onTap: () => context.go('/menu'),
      child: Container(
        padding: const EdgeInsets.all(16),
        decoration: BoxDecoration(
          gradient: const LinearGradient(colors: AppColors.cardGradient),
          borderRadius: BorderRadius.circular(16),
          border: Border.all(color: AppColors.primary.withValues(alpha: 0.2)),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                  decoration: BoxDecoration(
                    color: AppColors.primary,
                    borderRadius: BorderRadius.circular(20),
                  ),
                  child: Text(todayMenu.dayName,
                    style: AppTextStyles.labelSmall.copyWith(
                      color: Colors.white)),
                ),
                const Spacer(),
                const Icon(Icons.arrow_forward_ios_rounded,
                  size: 14, color: AppColors.primary),
              ],
            ),
            const SizedBox(height: 10),
            // Wrap: membungkus chip nama-nama makanan agar otomatis turun baris jika melebihi lebar layar.
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children: todayMenu.items.map((item) => _FoodChip(
                name: item.food.name,
                category: item.food.category,
              )).toList(),
            ),
          ],
        ),
      ),
    );
  }

  // Slider horizontal berisi kartu edukasi kelompok makanan sehat dan tips porsinya.
  Widget _buildNutritionGuide() {
    final guides = [
      const _NutritionGuide(
        emoji: '🍚',
        title: 'Karbohidrat',
        subtitle: 'Sumber energi utama',
        color: AppColors.carbs,
        bgColor: Color(0xFFFFFDE7),
        examples: ['Nasi', 'Roti Gandum', 'Ubi', 'Jagung'],
        tip: '½ piring per makan',
      ),
      const _NutritionGuide(
        emoji: '🍗',
        title: 'Protein',
        subtitle: 'Bangun & perbaiki otot',
        color: AppColors.protein,
        bgColor: Color(0xFFE0F7FA),
        examples: ['Ayam', 'Ikan', 'Telur', 'Tahu', 'Tempe'],
        tip: '¼ piring per makan',
      ),
      const _NutritionGuide(
        emoji: '🥦',
        title: 'Sayuran',
        subtitle: 'Kaya vitamin & serat',
        color: AppColors.success,
        bgColor: Color(0xFFE8F5E9),
        examples: ['Bayam', 'Brokoli', 'Wortel', 'Kangkung'],
        tip: '¼ piring per makan',
      ),
      const _NutritionGuide(
        emoji: '🍎',
        title: 'Buah-buahan',
        subtitle: 'Vitamin & antioksidan',
        color: AppColors.calories,
        bgColor: Color(0xFFFFEBEE),
        examples: ['Pisang', 'Jeruk', 'Apel', 'Pepaya'],
        tip: '2-3 porsi per hari',
      ),
      const _NutritionGuide(
        emoji: '🥑',
        title: 'Lemak Sehat',
        subtitle: 'Dukung fungsi otak',
        color: AppColors.secondary,
        bgColor: Color(0xFFFFF3E0),
        examples: ['Alpukat', 'Kacang', 'Minyak Zaitun', 'Ikan Salmon'],
        tip: 'Secukupnya, jangan berlebih',
      ),
    ];

    // ListView.separated: daftar geser horizontal yang efisien dengan pemisah jarak antar kartu 12dp.
    return SizedBox(
      height: 210,
      child: ListView.separated(
        scrollDirection: Axis.horizontal,
        padding: EdgeInsets.zero,
        itemCount: guides.length,
        separatorBuilder: (_, __) => const SizedBox(width: 12),
        itemBuilder: (context, index) {
          return _NutritionGuideCard(guide: guides[index]);
        },
      ),
    );
  }
}

// Komponen indikator melingkar kecil untuk menampilkan persentase asupan nutrisi terhadap target harian.
class _MiniNutritionBar extends StatelessWidget {
  final String label;
  final double value;
  final double target;
  final String unit;
  final Color color;

  const _MiniNutritionBar({
    required this.label, required this.value, required this.target,
    required this.unit, required this.color,
  });

  @override
  Widget build(BuildContext context) {
    final pct = target > 0 ? (value / target).clamp(0.0, 1.0) : 0.0;
    return Expanded(
      child: Column(
        children: [
          // Stack: menumpuk teks persentase tepat di tengah-tengah lingkaran CircularProgressIndicator.
          Stack(
            alignment: Alignment.center,
            children: [
              SizedBox(
                width: 50, height: 50,
                child: CircularProgressIndicator(
                  value: pct,
                  backgroundColor: color.withValues(alpha: 0.15),
                  valueColor: AlwaysStoppedAnimation<Color>(color),
                  strokeWidth: 5,
                ),
              ),
              Text(
                '${(pct * 100).toStringAsFixed(0)}%',
                style: AppTextStyles.labelSmall.copyWith(
                  color: color, fontSize: 10),
              ),
            ],
          ),
          const SizedBox(height: 6),
          Text(label, style: AppTextStyles.caption),
          Text(
            '${value.toStringAsFixed(0)}$unit',
            style: AppTextStyles.labelSmall.copyWith(color: color),
          ),
        ],
      ),
    );
  }
}

// Data penampung konfigurasi tombol aksi cepat.
class _QuickAction {
  final String label;
  final IconData icon;
  final Color color;
  final VoidCallback onTap;
  const _QuickAction(this.label, this.icon, this.color, this.onTap);
}

// Kartu interaktif untuk satu tombol aksi cepat pada grid beranda.
class _QuickActionCard extends StatelessWidget {
  final _QuickAction action;
  const _QuickActionCard({required this.action});

  @override
  Widget build(BuildContext context) {
    // GestureDetector: mendeteksi ketukan pada kartu fitur cepat.
    return GestureDetector(
      onTap: action.onTap,
      // AnimatedContainer: wadah tombol dengan warna aksen lembut dan sudut melengkung.
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 150),
        padding: const EdgeInsets.all(14),
        decoration: BoxDecoration(
          color: action.color.withValues(alpha: 0.08),
          borderRadius: BorderRadius.circular(16),
          border: Border.all(color: action.color.withValues(alpha: 0.2)),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Container(
              padding: const EdgeInsets.all(8),
              decoration: BoxDecoration(
                color: action.color.withValues(alpha: 0.15),
                borderRadius: BorderRadius.circular(10),
              ),
              child: Icon(action.icon, color: action.color, size: 22),
            ),
            const SizedBox(height: 8),
            Text(action.label,
              style: AppTextStyles.titleSmall.copyWith(color: action.color),
              maxLines: 2,
              overflow: TextOverflow.ellipsis),
          ],
        ),
      ),
    );
  }
}

// Chip kapsul kecil untuk menampilkan nama makanan pada kartu menu hari ini.
class _FoodChip extends StatelessWidget {
  final String name;
  final String category;
  const _FoodChip({required this.name, required this.category});

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
      decoration: BoxDecoration(
        color: AppColors.white,
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: AppColors.primary.withValues(alpha: 0.3)),
      ),
      child: Text(name,
        style: AppTextStyles.labelSmall.copyWith(color: AppColors.primary)),
    );
  }
}

// ── Nutrition Guide Data & Card ──────────────────────────────────────────────

// Model data edukasi gizi per kategori makanan.
class _NutritionGuide {
  final String emoji;
  final String title;
  final String subtitle;
  final Color color;
  final Color bgColor;
  final List<String> examples;
  final String tip;

  const _NutritionGuide({
    required this.emoji,
    required this.title,
    required this.subtitle,
    required this.color,
    required this.bgColor,
    required this.examples,
    required this.tip,
  });
}

// Kartu panduan nutrisi dengan warna pastel, contoh makanan, dan tips porsi konsumsi.
class _NutritionGuideCard extends StatelessWidget {
  final _NutritionGuide guide;
  const _NutritionGuideCard({required this.guide});

  @override
  Widget build(BuildContext context) {
    // Container: kartu berlatar warna pastel lembut sesuai jenis makronutrisi.
    return Container(
      width: 160,
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: guide.bgColor,
        borderRadius: BorderRadius.circular(18),
        border: Border.all(color: guide.color.withValues(alpha: 0.25)),
        boxShadow: [
          BoxShadow(
            color: guide.color.withValues(alpha: 0.08),
            blurRadius: 10,
            offset: const Offset(0, 4),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Emoji + nama kelompok gizi
          Row(
            children: [
              Text(guide.emoji, style: const TextStyle(fontSize: 26)),
              const SizedBox(width: 6),
              Expanded(
                child: Text(
                  guide.title,
                  style: AppTextStyles.titleSmall.copyWith(
                    color: guide.color,
                    fontWeight: FontWeight.w700,
                  ),
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                ),
              ),
            ],
          ),
          const SizedBox(height: 4),
          Text(
            guide.subtitle,
            style: AppTextStyles.caption.copyWith(
              color: guide.color.withValues(alpha: 0.8),
            ),
          ),
          const SizedBox(height: 10),
          // Wrap: menyusun label contoh makanan (misal Nasi, Jagung) secara ringkas.
          Expanded(
            child: Wrap(
              spacing: 4,
              runSpacing: 4,
              children: guide.examples.take(4).map((food) => Container(
                padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 3),
                decoration: BoxDecoration(
                  color: guide.color.withValues(alpha: 0.12),
                  borderRadius: BorderRadius.circular(8),
                ),
                child: Text(
                  food,
                  style: AppTextStyles.labelSmall.copyWith(
                    color: guide.color,
                    fontSize: 10,
                  ),
                ),
              )).toList(),
            ),
          ),
          const SizedBox(height: 8),
          // Kotak tip porsi makan harian yang disarankan.
          Container(
            width: double.infinity,
            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 5),
            decoration: BoxDecoration(
              color: guide.color.withValues(alpha: 0.15),
              borderRadius: BorderRadius.circular(8),
            ),
            child: Row(
              children: [
                Icon(Icons.tips_and_updates_rounded,
                  size: 11, color: guide.color),
                const SizedBox(width: 4),
                Expanded(
                  child: Text(
                    guide.tip,
                    style: AppTextStyles.labelSmall.copyWith(
                      color: guide.color,
                      fontSize: 9.5,
                    ),
                    maxLines: 2,
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}


class _RobotChatBubbleFab extends StatefulWidget {
  final VoidCallback onTap;

  const _RobotChatBubbleFab({required this.onTap});

  @override
  State<_RobotChatBubbleFab> createState() => _RobotChatBubbleFabState();
}

class _RobotChatBubbleFabState extends State<_RobotChatBubbleFab> {
  static const _prompts = [
    'Bingung? Tanya sini!',
    'Cek gizi menu MBG yuk!',
    'Ada alergi makanan?',
    'Tanya soal Isi Piringku!',
  ];

  int _index = 0;
  Timer? _timer;

  @override
  void initState() {
    super.initState();
    _timer = Timer.periodic(const Duration(seconds: 3), (_) {
      if (mounted) {
        setState(() => _index = (_index + 1) % _prompts.length);
      }
    });
  }

  @override
  void dispose() {
    _timer?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Transform.translate(
      offset: const Offset(0, 8),
      child: GestureDetector(
        onTap: widget.onTap,
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.end,
          children: [
            AnimatedSwitcher(
              duration: const Duration(milliseconds: 350),
              transitionBuilder: (child, anim) => FadeTransition(
                opacity: anim,
                child: SlideTransition(
                  position: Tween<Offset>(
                    begin: const Offset(0, 0.25),
                    end: Offset.zero,
                  ).animate(anim),
                  child: child,
                ),
              ),
              child: Container(
                key: ValueKey<int>(_index),
                margin: const EdgeInsets.only(bottom: 0, right: 6),
                padding:
                    const EdgeInsets.symmetric(horizontal: 12, vertical: 7),
                decoration: BoxDecoration(
                  color: Colors.white,
                  borderRadius: const BorderRadius.only(
                    topLeft: Radius.circular(14),
                    topRight: Radius.circular(14),
                    bottomLeft: Radius.circular(14),
                    bottomRight: Radius.circular(4),
                  ),
                  border: Border.all(
                    color: AppColors.primary.withValues(alpha: 0.35),
                  ),
                  boxShadow: [
                    BoxShadow(
                      color: Colors.black.withValues(alpha: 0.10),
                      blurRadius: 10,
                      offset: const Offset(0, 3),
                    ),
                  ],
                ),
                child: Text(
                  _prompts[_index],
                  style: AppTextStyles.caption.copyWith(
                    color: AppColors.primary,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ),
            ),
            const RobotMascotAvatar(
              size: 72,
              withBackground: false,
            ),
          ],
        ),
      ),
    );
  }
}
