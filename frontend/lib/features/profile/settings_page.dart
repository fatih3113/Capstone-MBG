// Halaman Pengaturan (Settings): konfigurasi tema gelap/terang, preferensi notifikasi pengingat makan, dan informasi versi aplikasi.

import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:provider/provider.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../../core/theme/app_colors.dart';
import '../../core/theme/app_text_styles.dart';
import '../../providers/theme_provider.dart';

class SettingsPage extends StatefulWidget {
  const SettingsPage({super.key});

  @override
  State<SettingsPage> createState() => _SettingsPageState();
}

class _SettingsPageState extends State<SettingsPage> {
  static const String _keyMealReminder = 'notif_meal_reminder';
  static const String _keyNewMenu = 'notif_new_menu';

  bool _mealReminder = true;
  bool _newMenuInfo = false;

  @override
  void initState() {
    super.initState();
    _loadNotificationPrefs();
  }

  Future<void> _loadNotificationPrefs() async {
    final prefs = await SharedPreferences.getInstance();
    if (!mounted) return;
    setState(() {
      _mealReminder = prefs.getBool(_keyMealReminder) ?? true;
      _newMenuInfo = prefs.getBool(_keyNewMenu) ?? false;
    });
  }

  Future<void> _setMealReminder(bool val) async {
    setState(() => _mealReminder = val);
    final prefs = await SharedPreferences.getInstance();
    await prefs.setBool(_keyMealReminder, val);
  }

  Future<void> _setNewMenuInfo(bool val) async {
    setState(() => _newMenuInfo = val);
    final prefs = await SharedPreferences.getInstance();
    await prefs.setBool(_keyNewMenu, val);
  }

  @override
  Widget build(BuildContext context) {
    // context.watch: memantau status tema aplikasi (gelap atau terang) dari ThemeProvider.
    final themeProvider = context.watch<ThemeProvider>();

    // Scaffold: kerangka halaman pengaturan dengan tombol kembali pada AppBar.
    return Scaffold(
      appBar: AppBar(
        title: const Text('Pengaturan'),
        leading: IconButton(
          onPressed: () => context.pop(),
          icon: const Icon(Icons.arrow_back_ios_new_rounded),
        ),
      ),
      // SingleChildScrollView: memastikan seluruh bagian menu pengaturan dapat digulir jika layar sempit.
      body: SingleChildScrollView(
        padding: const EdgeInsets.all(20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            // Bagian Tampilan (Saklar mode gelap)
            Text('Tampilan', style: AppTextStyles.titleMedium.copyWith(
              color: AppColors.textSecondary)),
            const SizedBox(height: 10),
            _SettingsCard(children: [
              _SettingsTile(
                icon: Icons.dark_mode_outlined,
                label: 'Mode Gelap',
                // Switch: saklar geser untuk mengaktifkan atau mematikan tema gelap aplikasi.
                trailing: Switch(
                  value: themeProvider.isDarkMode,
                  onChanged: (_) => themeProvider.toggleTheme(),
                  activeThumbColor: AppColors.primary,
                ),
              ),
            ]),
            const SizedBox(height: 20),

            // Bagian Notifikasi (Pengingat waktu makan & menu baru)
            Text('Notifikasi', style: AppTextStyles.titleMedium.copyWith(
              color: AppColors.textSecondary)),
            const SizedBox(height: 10),
            _SettingsCard(children: [
              _SettingsTile(
                icon: Icons.notifications_outlined,
                label: 'Pengingat Makan',
                trailing: Switch(
                  value: _mealReminder,
                  onChanged: _setMealReminder,
                  activeThumbColor: AppColors.primary,
                ),
              ),
              _SettingsTile(
                icon: Icons.campaign_outlined,
                label: 'Info Menu Baru',
                trailing: Switch(
                  value: _newMenuInfo,
                  onChanged: _setNewMenuInfo,
                  activeThumbColor: AppColors.primary,
                ),
              ),
            ]),
            const SizedBox(height: 20),

            // Bagian Informasi Aplikasi (Versi & Institusi Capstone)
            Text('Tentang', style: AppTextStyles.titleMedium.copyWith(
              color: AppColors.textSecondary)),
            const SizedBox(height: 10),
            _SettingsCard(children: [
              _SettingsTile(
                icon: Icons.info_outline,
                label: 'Versi Aplikasi',
                trailing: Text(
                  '1.0.0',
                  style: AppTextStyles.bodySmall.copyWith(
                    color: Theme.of(context).colorScheme.onSurface.withValues(alpha: 0.7),
                  ),
                ),
              ),
              const _SettingsTile(
                icon: Icons.school_outlined,
                label: 'Capstone Project 2026',
                trailing: SizedBox.shrink(),
              ),
            ]),
            const SizedBox(height: 32),
          ],
        ),
      ),
    );
  }

}

// Kartu berlatar mengikuti tema aktif (terang/gelap) dengan garis pembatas tipis antar-pengaturan.
class _SettingsCard extends StatelessWidget {
  final List<Widget> children;
  const _SettingsCard({required this.children});

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final isDark = theme.brightness == Brightness.dark;
    return Container(
      decoration: BoxDecoration(
        color: theme.cardColor,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(
          color: isDark ? theme.dividerColor : AppColors.cardBorder,
        ),
      ),
      child: Column(
        children: children.asMap().entries.map((e) => Column(
          children: [
            e.value,
            if (e.key < children.length - 1)
              const Divider(height: 1, indent: 54),
          ],
        )).toList(),
      ),
    );
  }
}

// Komponen baris pengaturan ListTile dengan ikon berlatar warna dan tombol aksi di sisi kanan.
class _SettingsTile extends StatelessWidget {
  final IconData icon;
  final String label;
  final Widget? trailing;
  final VoidCallback? onTap;
  final Color? iconColor;

  const _SettingsTile({
    required this.icon,
    required this.label,
    this.trailing,
    this.onTap,
    this.iconColor,
  });

  @override
  Widget build(BuildContext context) {
    // ListTile: komponen standar untuk baris daftar interaktif lengkap dengan ikon awal, judul, dan widget trailing.
    return ListTile(
      onTap: onTap,
      leading: Container(
        padding: const EdgeInsets.all(8),
        decoration: BoxDecoration(
          color: (iconColor ?? AppColors.primary).withValues(alpha: 0.1),
          borderRadius: BorderRadius.circular(10),
        ),
        child: Icon(icon, color: iconColor ?? AppColors.primary, size: 18),
      ),
      title: Text(
        label,
        style: AppTextStyles.titleSmall.copyWith(
          color: Theme.of(context).colorScheme.onSurface,
        ),
      ),
      trailing: trailing ?? (onTap != null
          ? const Icon(Icons.arrow_forward_ios_rounded,
              size: 14, color: AppColors.textHint)
          : null),
    );
  }
}
