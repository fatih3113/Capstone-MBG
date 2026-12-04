import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import '../../../core/theme/app_colors.dart';
import '../../../core/theme/app_text_styles.dart';
import '../../../core/utils/validators.dart';
import '../../../shared/widgets/allergy_selector.dart';
import '../../../shared/widgets/custom_text_field.dart';

/// Level institusi kesehatan (Posyandu / Puskesmas).
const kHealthLevels = {'posyandu', 'puskesmas'};

/// Model info SPPG hasil lookup `/sppg/by-code/:code`.
class SppgInfoItem {
  final String id;
  final String kode;
  final String nama;
  final String provinsi;
  final String kabupatenKota;
  final String kecamatan;

  const SppgInfoItem({
    required this.id,
    required this.kode,
    required this.nama,
    required this.provinsi,
    required this.kabupatenKota,
    required this.kecamatan,
  });

  factory SppgInfoItem.fromJson(Map<String, dynamic> j) => SppgInfoItem(
        id: j['id'] as String,
        kode: j['kode'] as String? ?? '',
        nama: j['nama'] as String? ?? '',
        provinsi: j['provinsi'] as String? ?? '',
        kabupatenKota:
            (j['kabupaten_kota'] ?? j['kabupatenKota']) as String? ?? '',
        kecamatan: j['kecamatan'] as String? ?? '',
      );
}

/// Model item sekolah / posyandu di bawah SPPG.
class SchoolChoiceItem {
  final String id;
  final String name;
  final String level;

  const SchoolChoiceItem({
    required this.id,
    required this.name,
    required this.level,
  });

  factory SchoolChoiceItem.fromJson(Map<String, dynamic> j) =>
      SchoolChoiceItem(
        id: j['id'] as String,
        name: j['name'] as String? ?? '',
        level: j['level'] as String? ?? '',
      );
}

/// Indikator progres langkah (dipakai di RegisterPage & CompleteProfilePage).
class StepProgressIndicator extends StatelessWidget {
  final int current;
  final int total;

  const StepProgressIndicator({
    super.key,
    required this.current,
    required this.total,
  });

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(24, 8, 24, 0),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            'Langkah ${current + 1} dari $total',
            style: AppTextStyles.bodySmall
                .copyWith(color: AppColors.textSecondary),
          ),
          const SizedBox(height: 6),
          ClipRRect(
            borderRadius: BorderRadius.circular(4),
            child: LinearProgressIndicator(
              value: (current + 1) / total,
              backgroundColor: AppColors.surfaceVariant,
              color: AppColors.primary,
              minHeight: 6,
            ),
          ),
          const SizedBox(height: 12),
        ],
      ),
    );
  }
}

/// Pemisah "atau" + tombol "Lanjutkan dengan Google".
class GoogleContinueSection extends StatelessWidget {
  final bool isLoading;
  final VoidCallback? onPressed;

  const GoogleContinueSection({
    super.key,
    required this.isLoading,
    required this.onPressed,
  });

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        Row(
          children: [
            const Expanded(child: Divider(color: AppColors.cardBorder)),
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 12),
              child: Text(
                'atau',
                style: AppTextStyles.bodySmall
                    .copyWith(color: AppColors.textSecondary),
              ),
            ),
            const Expanded(child: Divider(color: AppColors.cardBorder)),
          ],
        ),
        const SizedBox(height: 16),
        SizedBox(
          width: double.infinity,
          height: 50,
          child: OutlinedButton(
            onPressed: isLoading ? null : onPressed,
            style: OutlinedButton.styleFrom(
              backgroundColor: Colors.white,
              foregroundColor: AppColors.textPrimary,
              side: const BorderSide(color: AppColors.cardBorder),
              shape: RoundedRectangleBorder(
                borderRadius: BorderRadius.circular(12),
              ),
            ),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                Container(
                  width: 22,
                  height: 22,
                  alignment: Alignment.center,
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    border: Border.all(color: AppColors.cardBorder),
                  ),
                  child: const Text(
                    'G',
                    style: TextStyle(
                      fontWeight: FontWeight.w700,
                      fontSize: 14,
                      color: Color(0xFF4285F4),
                    ),
                  ),
                ),
                const SizedBox(width: 10),
                const Text(
                  'Lanjutkan dengan Google',
                  style: TextStyle(
                    fontSize: 15,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ],
            ),
          ),
        ),
      ],
    );
  }
}

// ─── Langkah Data Diri ────────────────────────────────────────────────────────
class ProfileStepForm extends StatelessWidget {
  final GlobalKey<FormState> formKey;
  final bool isPosyandu;
  final ValueChanged<bool> onUserTypeChanged;
  final TextEditingController nameCtrl;
  final String? selectedGender;
  final ValueChanged<String> onGenderChanged;
  final TextEditingController ageCtrl;
  final TextEditingController classCtrl;

  const ProfileStepForm({
    super.key,
    required this.formKey,
    required this.isPosyandu,
    required this.onUserTypeChanged,
    required this.nameCtrl,
    required this.selectedGender,
    required this.onGenderChanged,
    required this.ageCtrl,
    required this.classCtrl,
  });

  @override
  Widget build(BuildContext context) {
    return SingleChildScrollView(
      padding: const EdgeInsets.all(24),
      child: Form(
        key: formKey,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text('Data Diri', style: AppTextStyles.headlineSmall),
            const SizedBox(height: 4),
            Text(
              'Informasi tentang Anda',
              style: AppTextStyles.bodySmall
                  .copyWith(color: AppColors.textSecondary),
            ),
            const SizedBox(height: 20),
            const Text('Daftar sebagai', style: AppTextStyles.labelMedium),
            const SizedBox(height: 8),
            Row(
              children: [
                Expanded(
                  child: _UserTypeCard(
                    emoji: '🏫',
                    title: 'Siswa Sekolah',
                    subtitle: 'Penerima MBG di sekolah',
                    selected: !isPosyandu,
                    onTap: () => onUserTypeChanged(false),
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: _UserTypeCard(
                    emoji: '👶',
                    title: 'Peserta Posyandu',
                    subtitle: 'Balita / ibu di posyandu',
                    selected: isPosyandu,
                    onTap: () => onUserTypeChanged(true),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 20),
            CustomTextField(
              label: 'Nama Lengkap',
              hint: 'Masukkan nama lengkap',
              controller: nameCtrl,
              prefixIcon: const Icon(Icons.person_outline,
                  color: AppColors.textHint, size: 20),
              validator: Validators.name,
            ),
            const SizedBox(height: 16),
            const Text('Jenis Kelamin', style: AppTextStyles.labelMedium),
            const SizedBox(height: 6),
            FormField<String>(
              initialValue: selectedGender,
              validator: (_) =>
                  selectedGender == null ? 'Pilih jenis kelamin' : null,
              builder: (field) => Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      _GenderChip(
                        label: 'Laki-laki',
                        selected: selectedGender == 'L',
                        onTap: () {
                          onGenderChanged('L');
                          field.didChange('L');
                        },
                      ),
                      const SizedBox(width: 12),
                      _GenderChip(
                        label: 'Perempuan',
                        selected: selectedGender == 'P',
                        onTap: () {
                          onGenderChanged('P');
                          field.didChange('P');
                        },
                      ),
                    ],
                  ),
                  if (field.hasError) ...[
                    const SizedBox(height: 6),
                    Text(
                      field.errorText!,
                      style: AppTextStyles.bodySmall
                          .copyWith(color: AppColors.error),
                    ),
                  ],
                ],
              ),
            ),
            const SizedBox(height: 16),
            CustomTextField(
              label: 'Umur',
              hint: isPosyandu ? 'Contoh: 3 (tahun)' : 'Contoh: 12',
              controller: ageCtrl,
              keyboardType: TextInputType.number,
              prefixIcon: const Icon(Icons.cake_outlined,
                  color: AppColors.textHint, size: 20),
              validator:
                  isPosyandu ? (v) => Validators.age(v, min: 0) : Validators.age,
            ),
            if (!isPosyandu) ...[
              const SizedBox(height: 16),
              CustomTextField(
                label: 'Kelas',
                hint: 'Contoh: 7A atau VII',
                controller: classCtrl,
                prefixIcon: const Icon(Icons.class_outlined,
                    color: AppColors.textHint, size: 20),
              ),
            ],
          ],
        ),
      ),
    );
  }
}

// ─── Langkah Alergi ───────────────────────────────────────────────────────────
class AllergyStepForm extends StatelessWidget {
  final GlobalKey<FormState> formKey;
  final AllergySelection allergy;
  final ValueChanged<AllergySelection> onAllergyChanged;

  const AllergyStepForm({
    super.key,
    required this.formKey,
    required this.allergy,
    required this.onAllergyChanged,
  });

  @override
  Widget build(BuildContext context) {
    return SingleChildScrollView(
      padding: const EdgeInsets.all(24),
      child: Form(
        key: formKey,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text('Data Alergi', style: AppTextStyles.headlineSmall),
            const SizedBox(height: 4),
            Text(
              'Pilih alergi makanan yang Anda miliki',
              style: AppTextStyles.bodySmall
                  .copyWith(color: AppColors.textSecondary),
            ),
            const SizedBox(height: 20),
            AllergySelector(
              initialValue: allergy,
              onChanged: onAllergyChanged,
              required: true,
            ),
            const SizedBox(height: 16),
            const AllergyConsentNote(),
          ],
        ),
      ),
    );
  }
}

// ─── Langkah SPPG & Lembaga ───────────────────────────────────────────────────
class SppgInstitutionStepForm extends StatelessWidget {
  final GlobalKey<FormState> formKey;
  final TextEditingController sppgCodeCtrl;
  final SppgInfoItem? foundSppg;
  final String? sppgError;
  final bool checkingCode;
  final VoidCallback onCheckCode;
  final List<SchoolChoiceItem> schools;
  final bool loadingSchools;
  final SchoolChoiceItem? selectedSchool;
  final ValueChanged<SchoolChoiceItem?> onSchoolSelected;
  final bool newInstitution;
  final ValueChanged<bool> onNewInstitutionToggled;
  final TextEditingController instNameCtrl;
  final String? instLevel;
  final ValueChanged<String?> onInstLevelChanged;
  final TextEditingController instCityCtrl;
  final bool isPosyandu;

  const SppgInstitutionStepForm({
    super.key,
    required this.formKey,
    required this.sppgCodeCtrl,
    this.foundSppg,
    this.sppgError,
    required this.checkingCode,
    required this.onCheckCode,
    required this.schools,
    required this.loadingSchools,
    this.selectedSchool,
    required this.onSchoolSelected,
    required this.newInstitution,
    required this.onNewInstitutionToggled,
    required this.instNameCtrl,
    this.instLevel,
    required this.onInstLevelChanged,
    required this.instCityCtrl,
    required this.isPosyandu,
  });

  @override
  Widget build(BuildContext context) {
    return SingleChildScrollView(
      padding: const EdgeInsets.all(24),
      child: Form(
        key: formKey,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text('SPPG & Lembaga', style: AppTextStyles.headlineSmall),
            const SizedBox(height: 4),
            Text(
              'Masukkan kode SPPG yang membina sekolah/posyandu Anda',
              style: AppTextStyles.bodySmall
                  .copyWith(color: AppColors.textSecondary),
            ),
            const SizedBox(height: 20),

            // ── Input Kode SPPG ──────────────────────────────────
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Expanded(
                  child: TextFormField(
                    controller: sppgCodeCtrl,
                    textCapitalization: TextCapitalization.characters,
                    inputFormatters: [_UpperCaseFormatter()],
                    decoration: InputDecoration(
                      labelText: 'Kode SPPG',
                      hintText: 'Contoh: SPPG-3374-001',
                      prefixIcon: const Icon(Icons.qr_code_outlined,
                          color: AppColors.textHint, size: 20),
                      errorText: sppgError,
                    ),
                    validator: (_) {
                      if (foundSppg == null) {
                        return 'Verifikasi kode SPPG terlebih dahulu';
                      }
                      return null;
                    },
                  ),
                ),
                const SizedBox(width: 8),
                Padding(
                  padding: const EdgeInsets.only(top: 4),
                  child: ElevatedButton(
                    onPressed: checkingCode ? null : onCheckCode,
                    style: ElevatedButton.styleFrom(
                      backgroundColor: AppColors.primary,
                      foregroundColor: Colors.white,
                      padding: const EdgeInsets.symmetric(
                          horizontal: 14, vertical: 16),
                      shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(10)),
                    ),
                    child: checkingCode
                        ? const SizedBox(
                            width: 18,
                            height: 18,
                            child: CircularProgressIndicator(
                                strokeWidth: 2, color: Colors.white),
                          )
                        : const Text('Cek',
                            style: TextStyle(fontWeight: FontWeight.w600)),
                  ),
                ),
              ],
            ),

            // ── Kartu Info SPPG ───────────────────────────────────
            if (foundSppg != null) ...[
              const SizedBox(height: 16),
              Container(
                padding: const EdgeInsets.all(14),
                decoration: BoxDecoration(
                  color: AppColors.primary.withValues(alpha: 0.07),
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(
                      color: AppColors.primary.withValues(alpha: 0.25)),
                ),
                child: Row(
                  children: [
                    Container(
                      padding: const EdgeInsets.all(8),
                      decoration: BoxDecoration(
                          color: AppColors.primary.withValues(alpha: 0.15),
                          shape: BoxShape.circle),
                      child: const Icon(Icons.verified_outlined,
                          color: AppColors.primary, size: 22),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            foundSppg!.nama,
                            style: AppTextStyles.labelMedium
                                .copyWith(color: AppColors.primary),
                          ),
                          const SizedBox(height: 2),
                          Text(
                            '${foundSppg!.kecamatan}, ${foundSppg!.kabupatenKota}',
                            style: AppTextStyles.bodySmall.copyWith(
                                color: AppColors.textSecondary),
                          ),
                          Text(
                            foundSppg!.provinsi,
                            style: AppTextStyles.bodySmall.copyWith(
                                color: AppColors.textSecondary),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),

              const SizedBox(height: 20),
              Text(
                isPosyandu ? 'Pilih Posyandu Anda' : 'Pilih Sekolah Anda',
                style: AppTextStyles.labelMedium,
              ),
              const SizedBox(height: 8),

              if (loadingSchools)
                const Center(child: CircularProgressIndicator())
              else ...[
                ...schools.map(
                  (school) {
                    final isSelected = selectedSchool?.id == school.id;
                    return ListTile(
                      title: Text(school.name, style: AppTextStyles.bodyMedium),
                      subtitle: Text(
                        school.level,
                        style: AppTextStyles.bodySmall
                            .copyWith(color: AppColors.textSecondary),
                      ),
                      leading: Icon(
                        isSelected
                            ? Icons.radio_button_checked
                            : Icons.radio_button_unchecked,
                        color: isSelected
                            ? AppColors.primary
                            : AppColors.textHint,
                      ),
                      onTap: () {
                        onSchoolSelected(school);
                        onNewInstitutionToggled(false);
                      },
                      contentPadding: EdgeInsets.zero,
                      dense: true,
                    );
                  },
                ),

                // ── Opsi tambah lembaga baru ───────────────────
                InkWell(
                  onTap: () => onNewInstitutionToggled(!newInstitution),
                  borderRadius: BorderRadius.circular(8),
                  child: Padding(
                    padding: const EdgeInsets.symmetric(vertical: 10),
                    child: Row(
                      children: [
                        Icon(
                          newInstitution
                              ? Icons.check_circle
                              : Icons.add_circle_outline,
                          color: AppColors.primary,
                          size: 22,
                        ),
                        const SizedBox(width: 10),
                        Text(
                          isPosyandu
                              ? 'Posyandu saya belum terdaftar'
                              : 'Sekolah saya belum terdaftar',
                          style: AppTextStyles.bodyMedium
                              .copyWith(color: AppColors.primary),
                        ),
                      ],
                    ),
                  ),
                ),

                // ── Form lembaga baru ──────────────────────────
                if (newInstitution) ...[
                  const SizedBox(height: 12),
                  Container(
                    padding: const EdgeInsets.all(14),
                    decoration: BoxDecoration(
                      color: AppColors.surfaceVariant,
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(color: AppColors.cardBorder),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          'Data Lembaga Baru',
                          style: AppTextStyles.labelMedium
                              .copyWith(color: AppColors.textSecondary),
                        ),
                        const SizedBox(height: 12),
                        TextFormField(
                          controller: instNameCtrl,
                          decoration: InputDecoration(
                            labelText: isPosyandu
                                ? 'Nama Posyandu *'
                                : 'Nama Sekolah *',
                            hintText: isPosyandu
                                ? 'Contoh: Posyandu Melati'
                                : 'Contoh: SDN 01 Jakarta',
                          ),
                          validator: (v) {
                            if (newInstitution &&
                                (v == null || v.trim().isEmpty)) {
                              return 'Nama lembaga wajib diisi';
                            }
                            return null;
                          },
                        ),
                        if (!isPosyandu) ...[
                          const SizedBox(height: 12),
                          DropdownButtonFormField<String>(
                            // ignore: deprecated_member_use
                            value: instLevel,
                            decoration:
                                const InputDecoration(labelText: 'Jenjang *'),
                            items: const [
                              DropdownMenuItem(
                                  value: 'SD', child: Text('SD')),
                              DropdownMenuItem(
                                  value: 'SMP', child: Text('SMP')),
                              DropdownMenuItem(
                                  value: 'SMA', child: Text('SMA')),
                              DropdownMenuItem(
                                  value: 'SMK', child: Text('SMK')),
                            ],
                            onChanged: onInstLevelChanged,
                            validator: (v) {
                              if (newInstitution && !isPosyandu && v == null) {
                                return 'Pilih jenjang';
                              }
                              return null;
                            },
                          ),
                        ],
                        const SizedBox(height: 12),
                        TextFormField(
                          controller: instCityCtrl,
                          decoration: const InputDecoration(
                            labelText: 'Kota (opsional)',
                            hintText: 'Contoh: Jakarta Selatan',
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              ],
            ],
          ],
        ),
      ),
    );
  }
}

class _UserTypeCard extends StatelessWidget {
  final String emoji;
  final String title;
  final String subtitle;
  final bool selected;
  final VoidCallback onTap;

  const _UserTypeCard({
    required this.emoji,
    required this.title,
    required this.subtitle,
    required this.selected,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: onTap,
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 200),
        padding: const EdgeInsets.all(14),
        decoration: BoxDecoration(
          color: selected
              ? AppColors.primary.withValues(alpha: 0.1)
              : AppColors.surfaceVariant,
          borderRadius: BorderRadius.circular(12),
          border: Border.all(
            color: selected ? AppColors.primary : AppColors.cardBorder,
            width: selected ? 2 : 1,
          ),
        ),
        child: Column(
          children: [
            Text(emoji, style: const TextStyle(fontSize: 28)),
            const SizedBox(height: 6),
            Text(
              title,
              style: AppTextStyles.labelMedium.copyWith(
                  color:
                      selected ? AppColors.primary : AppColors.textPrimary),
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: 2),
            Text(
              subtitle,
              style: AppTextStyles.bodySmall
                  .copyWith(color: AppColors.textSecondary),
              textAlign: TextAlign.center,
            ),
          ],
        ),
      ),
    );
  }
}

class _GenderChip extends StatelessWidget {
  final String label;
  final bool selected;
  final VoidCallback onTap;

  const _GenderChip({
    required this.label,
    required this.selected,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: onTap,
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 200),
        padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 10),
        decoration: BoxDecoration(
          color: selected ? AppColors.primary : AppColors.surfaceVariant,
          borderRadius: BorderRadius.circular(10),
          border: Border.all(
              color: selected ? AppColors.primary : AppColors.cardBorder),
        ),
        child: Text(
          label,
          style: AppTextStyles.labelMedium.copyWith(
              color: selected ? Colors.white : AppColors.textSecondary),
        ),
      ),
    );
  }
}

class _UpperCaseFormatter extends TextInputFormatter {
  @override
  TextEditingValue formatEditUpdate(
      TextEditingValue oldValue, TextEditingValue newValue) {
    return newValue.copyWith(
      text: newValue.text.toUpperCase(),
      selection: newValue.selection,
    );
  }
}
