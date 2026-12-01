// Halaman Menu MBG Mingguan: menampilkan jadwal hidangan makanan Makan Bergizi Gratis per hari
// beserta gramatur porsi, kandungan gizi lengkap (termasuk serat sesuai BGN),
// evaluasi AKG resmi, penilaian Machine Learning, dan SPPG penyedia.

import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:provider/provider.dart';
import '../../core/constants/mbg_akg_constants.dart';
import '../../core/theme/app_colors.dart';
import '../../core/theme/app_text_styles.dart';
import '../../core/utils/formatters.dart';
import '../../data/models/mbg_menu_model.dart';
import '../../data/models/nutrition_model.dart';
import '../../providers/auth_provider.dart';
import '../../providers/menu_provider.dart';
import '../../shared/widgets/state_widgets.dart';

class MbgMenuPage extends StatefulWidget {
  const MbgMenuPage({super.key});

  @override
  State<MbgMenuPage> createState() => _MbgMenuPageState();
}

class _MbgMenuPageState extends State<MbgMenuPage> {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      context.read<MenuProvider>().loadWeeklyMenu();
    });
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFF8FAFC),
      appBar: AppBar(
        title: const Text('Menu MBG Mingguan'),
        elevation: 0,
      ),
      body: Consumer<MenuProvider>(
        builder: (context, menu, _) {
          if (menu.isLoading) {
            return const AppLoadingWidget(message: 'Memuat menu MBG...');
          }
          if (menu.error != null) {
            return AppErrorWidget(
              message: menu.error!,
              onRetry: () => menu.loadWeeklyMenu(),
            );
          }
          return Column(
            children: [
              _buildDaySelector(menu),
              Expanded(child: _buildMenuContent(context, menu)),
            ],
          );
        },
      ),
    );
  }

  // ─── Tab Hari (Senin–Jumat) ──────────────────────────────────────────────────
  Widget _buildDaySelector(MenuProvider menu) {
    return Container(
      color: Colors.white,
      padding: const EdgeInsets.symmetric(vertical: 12),
      child: SingleChildScrollView(
        scrollDirection: Axis.horizontal,
        padding: const EdgeInsets.symmetric(horizontal: 16),
        child: Row(
          children: menu.weeklyMenus.asMap().entries.map((e) {
            final isSelected = e.key == menu.selectedDayIndex;
            final isToday = DateTime.now().weekday == e.key + 1;
            return GestureDetector(
              onTap: () => menu.selectDay(e.key),
              child: AnimatedContainer(
                duration: const Duration(milliseconds: 200),
                margin: const EdgeInsets.only(right: 10),
                padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 10),
                decoration: BoxDecoration(
                  color: isSelected ? AppColors.primary : AppColors.surfaceVariant,
                  borderRadius: BorderRadius.circular(12),
                  border: isToday && !isSelected
                      ? Border.all(color: AppColors.primary, width: 1.5)
                      : null,
                ),
                child: Column(
                  children: [
                    Text(
                      e.value.dayName,
                      style: AppTextStyles.labelMedium.copyWith(
                        color: isSelected ? Colors.white : AppColors.textPrimary,
                        fontWeight: isSelected ? FontWeight.w700 : FontWeight.w500,
                      ),
                    ),
                    if (isToday)
                      Container(
                        margin: const EdgeInsets.only(top: 4),
                        width: 5,
                        height: 5,
                        decoration: BoxDecoration(
                          color: isSelected ? Colors.white : AppColors.primary,
                          shape: BoxShape.circle,
                        ),
                      ),
                  ],
                ),
              ),
            );
          }).toList(),
        ),
      ),
    );
  }

  // ─── Konten Menu ─────────────────────────────────────────────────────────────
  Widget _buildMenuContent(BuildContext context, MenuProvider menu) {
    final selectedMenu = menu.selectedMenu;
    if (selectedMenu == null) {
      return const EmptyStateWidget(
        title: 'Menu tidak tersedia',
        subtitle: 'Menu untuk hari ini belum diatur oleh SPPG',
        icon: Icons.restaurant_menu_outlined,
      );
    }

    final total = selectedMenu.calculatedTotalNutrition;
    final auth = context.read<AuthProvider>();

    // Target sasaran: prioritaskan dari menu.sasaran, atau sekolah user, atau default SMA/SMK
    String targetSasaranId = selectedMenu.sasaran ?? 'sma_smk';
    if (auth.user?.schoolLevel != null) {
      final lvl = auth.user!.schoolLevel!.toUpperCase();
      if (lvl.contains('SMA') || lvl.contains('SMK')) {
        targetSasaranId = 'sma_smk';
      } else if (lvl.contains('SMP')) {
        targetSasaranId = 'smp_mts';
      } else if (lvl.contains('SD')) {
        targetSasaranId = 'sd_4_6';
      }
    }

    final sasaran = MbgAkgConstants.findById(targetSasaranId) ??
        MbgAkgConstants.sasaranUtama.firstWhere(
          (s) => s.id == 'sma_smk',
          orElse: () => MbgAkgConstants.sasaranUtama.last,
        );

    final titleMenu = selectedMenu.items.isNotEmpty
        ? selectedMenu.items.map((i) => i.food.name).join(', ')
        : 'Menu Makanan MBG';

    return SingleChildScrollView(
      padding: const EdgeInsets.all(16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // ── 1. Hero Card Foto & Judul Menu (gaya BGN) ──
          _buildBgnHeroCard(selectedMenu, sasaran, titleMenu),
          const SizedBox(height: 16),

          // ── 2. Tabel Kandungan Gizi (Persis BGN Radar) ──
          _buildBgnNutritionTable(total),
          const SizedBox(height: 16),

          // ── 3. Komposisi Menu (List BGN) ──
          _buildBgnCompositionCard(selectedMenu),
          const SizedBox(height: 16),

          // ── 4. Evaluasi AKG Resmi & Penilaian Machine Learning ──
          _buildAkgAndMlEvaluationCard(selectedMenu, total, sasaran),
          const SizedBox(height: 16),

          // ── 5. Rincian Komponen Makanan & Komponen Gizinya ──
          const Text('Rincian Komponen Menu & Gizi', style: AppTextStyles.titleMedium),
          const SizedBox(height: 6),
          Text(
            'Komponen gizi dihitung sesuai takaran porsi gramatur yang diinputkan:',
            style: AppTextStyles.caption.copyWith(color: AppColors.textSecondary),
          ),
          const SizedBox(height: 10),
          ...selectedMenu.items.map((item) => _buildFoodItemCard(context, item)),
          const SizedBox(height: 16),

          // ── 6. SPPG Penyedia ──
          _buildSppgProviderCard(selectedMenu),
          const SizedBox(height: 24),
        ],
      ),
    );
  }

  // ─── 1. Hero Card Foto & Judul Menu ──────────────────────────────────────────
  Widget _buildBgnHeroCard(MbgMenuModel menu, MbgSasaran sasaran, String titleMenu) {
    String porsiLabel = 'Porsi Besar';
    if (sasaran.id == 'sd_1_3' || sasaran.id == 'tk_paud' || sasaran.id == 'balita') {
      porsiLabel = 'Porsi Kecil';
    } else if (sasaran.id == 'sd_4_6') {
      porsiLabel = 'Porsi Sedang';
    }

    return Container(
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: const Color(0xFFE2E8F0)),
        boxShadow: const [
          BoxShadow(color: Color(0x08000000), blurRadius: 8, offset: Offset(0, 2)),
        ],
      ),
      clipBehavior: Clip.antiAlias,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Gambar menu jika ada foto menu MBG
          if (menu.imageUrl != null && menu.imageUrl!.isNotEmpty)
            Image.network(
              menu.imageUrl!,
              height: 180,
              width: double.infinity,
              fit: BoxFit.cover,
              errorBuilder: (_, __, ___) => const SizedBox.shrink(),
            ),

          Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                // Badge porsi & tanggal
                Row(
                  children: [
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                      decoration: BoxDecoration(
                        color: const Color(0xFF1E293B),
                        borderRadius: BorderRadius.circular(20),
                      ),
                      child: Text(
                        porsiLabel,
                        style: const TextStyle(
                          color: Colors.white,
                          fontSize: 11,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                    ),
                    const Spacer(),
                    Text(
                      '${menu.dayName.toUpperCase()}, ${AppFormatters.formatDate(menu.date).toUpperCase()}',
                      style: AppTextStyles.caption.copyWith(
                        color: const Color(0xFF64748B),
                        fontWeight: FontWeight.w700,
                        letterSpacing: 0.5,
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 8),

                // Target sasaran jenjang
                Text(
                  'Sasaran: ${sasaran.label}',
                  style: AppTextStyles.caption.copyWith(
                    color: AppColors.primary,
                    fontWeight: FontWeight.w600,
                  ),
                ),
                const SizedBox(height: 6),

                // Judul / daftar nama hidangan
                Text(
                  titleMenu,
                  style: AppTextStyles.titleMedium.copyWith(
                    fontWeight: FontWeight.w800,
                    height: 1.35,
                    color: const Color(0xFF0F172A),
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  // ─── 2. Tabel Kandungan Gizi (Persis BGN) ────────────────────────────────────
  Widget _buildBgnNutritionTable(NutritionModel total) {
    return Container(
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: const Color(0xFFE2E8F0)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 14, 16, 8),
            child: Text(
              'Kandungan Gizi',
              style: AppTextStyles.titleMedium.copyWith(
                fontWeight: FontWeight.w700,
                color: const Color(0xFF0F172A),
              ),
            ),
          ),
          const Divider(height: 1, color: Color(0xFFE2E8F0)),

          // Header kolom
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
            child: Row(
              children: [
                Expanded(
                  child: Text(
                    'ZAT GIZI',
                    style: AppTextStyles.caption.copyWith(
                      color: const Color(0xFF94A3B8),
                      fontWeight: FontWeight.w700,
                      letterSpacing: 0.8,
                    ),
                  ),
                ),
                Text(
                  'JUMLAH',
                  style: AppTextStyles.caption.copyWith(
                    color: const Color(0xFF94A3B8),
                    fontWeight: FontWeight.w700,
                    letterSpacing: 0.8,
                  ),
                ),
              ],
            ),
          ),
          const Divider(height: 1, color: Color(0xFFE2E8F0)),

          _bgnRow('Energi', '${total.calories.toStringAsFixed(1).replaceAll('.', ',')} kkal', isBold: true),
          _bgnRow('Protein', '${total.protein.toStringAsFixed(1).replaceAll('.', ',')} g'),
          _bgnRow('Lemak', '${total.fat.toStringAsFixed(1).replaceAll('.', ',')} g'),
          _bgnRow('Karbohidrat', '${total.carbs.toStringAsFixed(1).replaceAll('.', ',')} g'),
          _bgnRow('Serat', '${total.fiber.toStringAsFixed(1).replaceAll('.', ',')} g', isLast: true),
        ],
      ),
    );
  }

  Widget _bgnRow(String label, String value, {bool isBold = false, bool isLast = false}) {
    return Column(
      children: [
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 12),
          child: Row(
            children: [
              Expanded(
                child: Text(
                  label,
                  style: AppTextStyles.bodyMedium.copyWith(
                    color: const Color(0xFF334155),
                    fontWeight: isBold ? FontWeight.w700 : FontWeight.w500,
                  ),
                ),
              ),
              Text(
                value,
                style: AppTextStyles.bodyMedium.copyWith(
                  color: const Color(0xFF0F172A),
                  fontWeight: FontWeight.w700,
                ),
              ),
            ],
          ),
        ),
        if (!isLast) const Divider(height: 1, color: Color(0xFFF1F5F9)),
      ],
    );
  }

  // ─── 3. Komposisi Menu (List BGN) ────────────────────────────────────────────
  Widget _buildBgnCompositionCard(MbgMenuModel menu) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: const Color(0xFFF8FAFC),
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: const Color(0xFFE2E8F0)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              const Icon(Icons.menu_book_rounded, size: 16, color: AppColors.primary),
              const SizedBox(width: 8),
              Text(
                'Komposisi Menu:',
                style: AppTextStyles.titleSmall.copyWith(
                  fontWeight: FontWeight.w700,
                  color: const Color(0xFF1E293B),
                ),
              ),
            ],
          ),
          const SizedBox(height: 8),
          Text(
            menu.items.map((i) => '– ${i.food.name}').join('\n'),
            style: AppTextStyles.bodyMedium.copyWith(
              height: 1.5,
              color: const Color(0xFF334155),
            ),
          ),
        ],
      ),
    );
  }

  // ─── 4. Evaluasi AKG & Penilaian ML ──────────────────────────────────────────
  Widget _buildAkgAndMlEvaluationCard(MbgMenuModel menu, NutritionModel total, MbgSasaran sasaran) {
    final akgRows = [
      _AkgEvalItem('Energi (Kalori)', total.calories, '${sasaran.energiMin.toInt()}–${sasaran.energiMax.toInt()} kkal', sasaran.compareEnergy(total.calories)),
      _AkgEvalItem('Protein', total.protein, '${sasaran.proteinMin.toInt()}–${sasaran.proteinMax.toInt()} g', sasaran.compareProtein(total.protein)),
      _AkgEvalItem('Lemak', total.fat, '${sasaran.lemakMin.toInt()}–${sasaran.lemakMax.toInt()} g', sasaran.compareLemak(total.fat)),
      _AkgEvalItem('Karbohidrat', total.carbs, '${sasaran.karbohidratMin.toInt()}–${sasaran.karbohidratMax.toInt()} g', sasaran.compareKarbohidrat(total.carbs)),
      _AkgEvalItem('Serat', total.fiber, '≥ ${sasaran.seratMin} g', sasaran.compareSerat(total.fiber)),
    ];

    final terpenuhiCount = akgRows.where((r) => r.status == 'within').length;
    final ml = menu.mlAssessment;

    return Container(
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: const Color(0xFFE2E8F0)),
      ),
      clipBehavior: Clip.antiAlias,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          // Header Evaluasi
          Padding(
            padding: const EdgeInsets.all(16),
            child: Row(
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'Evaluasi Standar AKG (1x Makan MBG)',
                        style: AppTextStyles.titleMedium.copyWith(fontWeight: FontWeight.w700),
                      ),
                      const SizedBox(height: 2),
                      Text(
                        'Sasaran: ${sasaran.label} (30–35% AKG Harian)',
                        style: AppTextStyles.caption.copyWith(color: const Color(0xFF64748B)),
                      ),
                    ],
                  ),
                ),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
                  decoration: BoxDecoration(
                    color: terpenuhiCount >= 4 ? const Color(0xFFDCFCE7) : const Color(0xFFFEF3C7),
                    borderRadius: BorderRadius.circular(20),
                  ),
                  child: Text(
                    '$terpenuhiCount/${akgRows.length} Terpenuhi',
                    style: TextStyle(
                      fontSize: 11,
                      fontWeight: FontWeight.w700,
                      color: terpenuhiCount >= 4 ? const Color(0xFF166534) : const Color(0xFF92400E),
                    ),
                  ),
                ),
              ],
            ),
          ),
          const Divider(height: 1, color: Color(0xFFE2E8F0)),

          // Header Tabel Evaluasi
          const Padding(
            padding: EdgeInsets.symmetric(horizontal: 16, vertical: 8),
            child: Row(
              children: [
                Expanded(flex: 3, child: Text('Zat Gizi', style: TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: Color(0xFF94A3B8)))),
                Expanded(flex: 2, child: Text('Total', style: TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: Color(0xFF94A3B8)))),
                Expanded(flex: 3, child: Text('Target MBG', style: TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: Color(0xFF94A3B8)))),
                Expanded(flex: 2, child: Align(alignment: Alignment.centerRight, child: Text('Status', style: TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: Color(0xFF94A3B8))))),
              ],
            ),
          ),
          const Divider(height: 1, color: Color(0xFFF1F5F9)),

          ...akgRows.map((r) => _buildAkgRowItem(r)),
          const SizedBox(height: 12),

          // ── Penilaian Machine Learning Box ──
          Container(
            padding: const EdgeInsets.all(14),
            decoration: const BoxDecoration(
              color: Color(0xFFFAF5FF),
              border: Border(top: BorderSide(color: Color(0xFFF3E8FF))),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    const Icon(Icons.auto_awesome_rounded, size: 16, color: Color(0xFF9333EA)),
                    const SizedBox(width: 8),
                    const Expanded(
                      child: Text(
                        'Penilaian ML (Pembanding Kedua)',
                        style: TextStyle(
                          fontSize: 13,
                          fontWeight: FontWeight.w700,
                          color: Color(0xFF6B21A8),
                        ),
                      ),
                    ),
                    Container(
                      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                      decoration: BoxDecoration(
                        color: ml?.modelAvailable == true
                            ? const Color(0xFFE9D5FF)
                            : const Color(0xFFE2E8F0),
                        borderRadius: BorderRadius.circular(12),
                      ),
                      child: Text(
                        ml?.modelAvailable == true ? 'Model Aktif' : 'Model Offline',
                        style: TextStyle(
                          fontSize: 10,
                          fontWeight: FontWeight.w700,
                          color: ml?.modelAvailable == true ? const Color(0xFF581C87) : const Color(0xFF64748B),
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 10),

                if (ml != null && ml.modelAvailable) ...[
                  Wrap(
                    spacing: 6,
                    runSpacing: 6,
                    children: [
                      _mlStatusBadge('Energi', ml.statusEnergi),
                      _mlStatusBadge('Protein', ml.statusProtein),
                      _mlStatusBadge('Lemak', ml.statusLemak),
                      _mlStatusBadge('Karbo', ml.statusKarbohidrat),
                      _mlStatusBadge('Serat', ml.statusSerat),
                    ],
                  ),
                  const SizedBox(height: 8),
                  Text(
                    ml.catatan ?? 'Hasil model ML merupakan pembanding kedua untuk evaluasi gizi sasaran.',
                    style: const TextStyle(fontSize: 11, color: Color(0xFF7E22CE), height: 1.3),
                  ),
                ] else ...[
                  const Text(
                    'Layanan ML pembanding sedang memuat atau offline. Evaluasi Aturan AKG resmi tetap berlaku.',
                    style: TextStyle(fontSize: 11, color: Color(0xFF64748B)),
                  ),
                ],
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildAkgRowItem(_AkgEvalItem r) {
    Color bg;
    Color fg;
    String label;
    if (r.status == 'within') {
      bg = const Color(0xFFDCFCE7);
      fg = const Color(0xFF166534);
      label = 'Sesuai';
    } else if (r.status == 'above') {
      bg = const Color(0xFFFEE2E2);
      fg = const Color(0xFF991B1B);
      label = 'Di Atas';
    } else {
      bg = const Color(0xFFFEF3C7);
      fg = const Color(0xFF92400E);
      label = 'Di Bawah';
    }

    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
      child: Row(
        children: [
          Expanded(flex: 3, child: Text(r.label, style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600, color: Color(0xFF1E293B)))),
          Expanded(flex: 2, child: Text(r.valueStr, style: const TextStyle(fontSize: 12, color: Color(0xFF334155)))),
          Expanded(flex: 3, child: Text(r.targetStr, style: const TextStyle(fontSize: 11, color: Color(0xFF64748B)))),
          Expanded(
            flex: 2,
            child: Align(
              alignment: Alignment.centerRight,
              child: Container(
                padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 2),
                decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(10)),
                child: Text(label, style: TextStyle(fontSize: 10, fontWeight: FontWeight.w700, color: fg)),
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _mlStatusBadge(String nutrient, String status) {
    Color bg;
    Color fg;
    String cleanStatus;
    if (status == 'dalam_rentang' || status == 'terpenuhi') {
      bg = const Color(0xFFDCFCE7);
      fg = const Color(0xFF166534);
      cleanStatus = 'Sesuai';
    } else if (status == 'di_atas') {
      bg = const Color(0xFFFEE2E2);
      fg = const Color(0xFF991B1B);
      cleanStatus = 'Lebih';
    } else if (status == 'di_bawah') {
      bg = const Color(0xFFFEF3C7);
      fg = const Color(0xFF92400E);
      cleanStatus = 'Kurang';
    } else {
      bg = const Color(0xFFE2E8F0);
      fg = const Color(0xFF475569);
      cleanStatus = '—';
    }

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
      decoration: BoxDecoration(color: bg, borderRadius: BorderRadius.circular(8)),
      child: Text(
        '$nutrient: $cleanStatus',
        style: TextStyle(fontSize: 10, fontWeight: FontWeight.w700, color: fg),
      ),
    );
  }

  // ─── 5. Kartu Item Makanan & Gizi Per Item ────────────────────────────────────
  Widget _buildFoodItemCard(BuildContext context, MbgMenuItemModel item) {
    final n = item.food.nutrition;
    final scaled = n?.scaleByPortion(item.portionGram);

    return GestureDetector(
      onTap: () => context.push('/menu/food/${item.food.id}', extra: item.food),
      child: Container(
        margin: const EdgeInsets.only(bottom: 10),
        decoration: BoxDecoration(
          color: Colors.white,
          borderRadius: BorderRadius.circular(14),
          border: Border.all(color: const Color(0xFFE2E8F0)),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Padding(
              padding: const EdgeInsets.all(12),
              child: Row(
                children: [
                  Container(
                    width: 44,
                    height: 44,
                    decoration: BoxDecoration(
                      color: _getCategoryColor(item.food.category).withValues(alpha: 0.12),
                      borderRadius: BorderRadius.circular(10),
                    ),
                    child: Center(
                      child: Text(
                        _getCategoryEmoji(item.food.category),
                        style: const TextStyle(fontSize: 22),
                      ),
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(item.food.name, style: AppTextStyles.titleSmall),
                        const SizedBox(height: 3),
                        Row(
                          children: [
                            _CategoryBadge(
                              label: item.food.category,
                              color: _getCategoryColor(item.food.category),
                            ),
                            const SizedBox(width: 8),
                            Text(
                              '${item.portionGram.toStringAsFixed(0)} g',
                              style: AppTextStyles.caption.copyWith(fontWeight: FontWeight.w600),
                            ),
                          ],
                        ),
                      ],
                    ),
                  ),
                  const Icon(Icons.arrow_forward_ios_rounded, size: 12, color: Color(0xFF94A3B8)),
                ],
              ),
            ),

            if (scaled != null) ...[
              const Divider(height: 1, color: Color(0xFFF1F5F9)),
              Padding(
                padding: const EdgeInsets.fromLTRB(12, 8, 12, 10),
                child: Wrap(
                  spacing: 6,
                  runSpacing: 4,
                  children: [
                    _nutrientChip('${scaled.calories.toStringAsFixed(0)} kkal', AppColors.calories),
                    _nutrientChip('P: ${scaled.protein.toStringAsFixed(1)}g', AppColors.protein),
                    _nutrientChip('L: ${scaled.fat.toStringAsFixed(1)}g', AppColors.fat),
                    _nutrientChip('KH: ${scaled.carbs.toStringAsFixed(1)}g', AppColors.carbs),
                    _nutrientChip('Serat: ${scaled.fiber.toStringAsFixed(1)}g', AppColors.fiber),
                  ],
                ),
              ),
            ],
          ],
        ),
      ),
    );
  }

  Widget _nutrientChip(String text, Color color) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 3),
      decoration: BoxDecoration(
        color: color.withValues(alpha: 0.08),
        borderRadius: BorderRadius.circular(6),
        border: Border.all(color: color.withValues(alpha: 0.2)),
      ),
      child: Text(
        text,
        style: TextStyle(fontSize: 10, fontWeight: FontWeight.w600, color: color),
      ),
    );
  }

  // ─── 6. SPPG Penyedia Card ───────────────────────────────────────────────────
  Widget _buildSppgProviderCard(MbgMenuModel menu) {
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: const Color(0xFFE2E8F0)),
      ),
      child: Row(
        children: [
          Container(
            padding: const EdgeInsets.all(8),
            decoration: BoxDecoration(
              color: const Color(0xFFFEF3C7),
              borderRadius: BorderRadius.circular(10),
            ),
            child: const Icon(Icons.storefront_rounded, color: Color(0xFFD97706), size: 20),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text(
                  'SPPG PENYEDIA',
                  style: TextStyle(
                    fontSize: 10,
                    fontWeight: FontWeight.w700,
                    color: Color(0xFF94A3B8),
                    letterSpacing: 0.5,
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  menu.sppgName,
                  style: AppTextStyles.bodyMedium.copyWith(
                    fontWeight: FontWeight.w700,
                    color: const Color(0xFF1E293B),
                  ),
                ),
              ],
            ),
          ),
          const Icon(Icons.verified_rounded, color: AppColors.primary, size: 18),
        ],
      ),
    );
  }

  Color _getCategoryColor(String category) {
    switch (category) {
      case 'Karbohidrat':    return AppColors.carbs;
      case 'Protein Hewani': return AppColors.calories;
      case 'Protein Nabati': return AppColors.protein;
      case 'Sayuran':        return AppColors.fiber;
      case 'Buah':           return AppColors.secondary;
      case 'Minuman':        return AppColors.info;
      default:               return AppColors.textSecondary;
    }
  }

  String _getCategoryEmoji(String category) {
    switch (category) {
      case 'Karbohidrat':    return '🍚';
      case 'Protein Hewani': return '🍗';
      case 'Protein Nabati': return '🫘';
      case 'Sayuran':        return '🥦';
      case 'Buah':           return '🍎';
      case 'Minuman':        return '🥛';
      default:               return '🍽️';
    }
  }
}

class _AkgEvalItem {
  final String label;
  final double value;
  final String targetStr;
  final String status;
  String get valueStr {
    if (label == 'Energi (Kalori)') return '${value.toStringAsFixed(1)} kkal';
    return '${value.toStringAsFixed(1)} g';
  }
  const _AkgEvalItem(this.label, this.value, this.targetStr, this.status);
}

class _CategoryBadge extends StatelessWidget {
  final String label;
  final Color color;
  const _CategoryBadge({required this.label, required this.color});

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 2),
      decoration: BoxDecoration(
        color: color.withValues(alpha: 0.1),
        borderRadius: BorderRadius.circular(12),
      ),
      child: Text(
        label,
        style: TextStyle(fontSize: 10, fontWeight: FontWeight.w600, color: color),
      ),
    );
  }
}
