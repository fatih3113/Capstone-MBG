// Halaman Registrasi Bertahap: 4 langkah (Akun → Data Diri → Alergi → SPPG & Lembaga).
// Setiap langkah divalidasi secara terpisah sebelum lanjut ke langkah berikutnya.
// Isian tidak hilang saat menekan tombol Kembali.

import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:go_router/go_router.dart';
import 'package:provider/provider.dart';
import '../../core/constants/api_constants.dart';
import '../../core/network/dio_client.dart';
import '../../core/theme/app_colors.dart';
import '../../core/theme/app_text_styles.dart';
import '../../core/utils/validators.dart';
import '../../data/services/auth_service.dart';
import '../../providers/auth_provider.dart';
import '../../shared/widgets/allergy_selector.dart';
import '../../shared/widgets/app_logo.dart';
import '../../shared/widgets/custom_button.dart';
import '../../shared/widgets/custom_text_field.dart';
import 'widgets/auth_success_dialog.dart';
import 'widgets/registration_steps.dart';

class RegisterPage extends StatefulWidget {
  const RegisterPage({super.key});

  @override
  State<RegisterPage> createState() => _RegisterPageState();
}

class _RegisterPageState extends State<RegisterPage> {
  final _pageController = PageController();
  int _currentStep = 0;
  static const int _totalSteps = 4;

  // ── Langkah 1: Akun ──────────────────────────────────────────────
  final _step1Key = GlobalKey<FormState>();
  final _emailCtrl = TextEditingController();
  final _otpCtrl = TextEditingController();
  final _passwordCtrl = TextEditingController();
  final _confirmPasswordCtrl = TextEditingController();
  final _otpAuthService = AuthService();
  String? _step1ServerError;
  String? _otpToken;
  String? _verificationToken;
  String? _verifiedEmail;
  bool _sendingOtp = false;
  bool _verifyingOtp = false;

  // ── Langkah 2: Data Diri ──────────────────────────────────────────
  final _step2Key = GlobalKey<FormState>();
  bool _isPosyandu = false;
  final _nameCtrl = TextEditingController();
  String? _selectedGender;
  final _ageCtrl = TextEditingController();
  final _classCtrl = TextEditingController();

  // ── Langkah 3: Alergi ─────────────────────────────────────────────
  final _step3Key = GlobalKey<FormState>();
  AllergySelection _allergy = const AllergySelection.empty();

  // ── Langkah 4: SPPG & Lembaga ────────────────────────────────────
  final _step4Key = GlobalKey<FormState>();
  final _sppgCodeCtrl = TextEditingController();
  SppgInfoItem? _foundSppg;
  String? _sppgError;
  bool _checkingCode = false;
  List<SchoolChoiceItem> _schools = [];
  bool _loadingSchools = false;
  SchoolChoiceItem? _selectedSchool;
  bool _newInstitution = false;
  final _instNameCtrl = TextEditingController();
  String? _instLevel;
  final _instCityCtrl = TextEditingController();

  @override
  void initState() {
    super.initState();
    _emailCtrl.addListener(_onEmailChanged);
  }

  void _onEmailChanged() {
    final current = _emailCtrl.text.trim().toLowerCase();
    if (_verifiedEmail != null && current != _verifiedEmail) {
      setState(() {
        _verifiedEmail = null;
        _verificationToken = null;
        _otpToken = null;
        _otpCtrl.clear();
      });
    } else if (_otpToken != null && _verifiedEmail == null) {
      setState(() {
        _otpToken = null;
        _otpCtrl.clear();
      });
    }
  }

  @override
  void dispose() {
    _emailCtrl.removeListener(_onEmailChanged);
    _pageController.dispose();
    _emailCtrl.dispose();
    _otpCtrl.dispose();
    _passwordCtrl.dispose();
    _confirmPasswordCtrl.dispose();
    _nameCtrl.dispose();
    _ageCtrl.dispose();
    _classCtrl.dispose();
    _sppgCodeCtrl.dispose();
    _instNameCtrl.dispose();
    _instCityCtrl.dispose();
    super.dispose();
  }

  // ── Navigasi ──────────────────────────────────────────────────────
  void _nextStep() {
    final keys = [_step1Key, _step2Key, _step3Key, _step4Key];
    if (!keys[_currentStep].currentState!.validate()) return;
    if (_currentStep == 0 && _verificationToken == null) {
      _showError(
        'Verifikasi email dengan kode OTP terlebih dahulu sebelum melanjutkan.',
      );
      return;
    }
    if (_currentStep < _totalSteps - 1) {
      setState(() => _currentStep++);
      _pageController.animateToPage(
        _currentStep,
        duration: const Duration(milliseconds: 300),
        curve: Curves.easeInOut,
      );
    }
  }

  void _prevStep() {
    if (_currentStep > 0) {
      setState(() => _currentStep--);
      _pageController.animateToPage(
        _currentStep,
        duration: const Duration(milliseconds: 300),
        curve: Curves.easeInOut,
      );
    } else {
      context.pop();
    }
  }

  // ── Verifikasi OTP Email di Langkah 1 ─────────────────────────────
  Future<void> _sendRegisterOtp() async {
    final emailErr = Validators.email(_emailCtrl.text);
    if (emailErr != null) {
      _showError(emailErr);
      return;
    }
    setState(() {
      _sendingOtp = true;
      _step1ServerError = null;
    });
    final res = await _otpAuthService.sendRegisterOtp(
      email: _emailCtrl.text.trim(),
    );
    if (!mounted) return;
    setState(() => _sendingOtp = false);

    if (res.success && res.data != null) {
      setState(() {
        _otpToken = res.data!['otp_token'] as String?;
        _verificationToken = null;
        _verifiedEmail = null;
        _otpCtrl.clear();
      });
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(res.message.isNotEmpty
              ? res.message
              : 'Kode OTP telah dikirim ke email Anda.'),
          backgroundColor: AppColors.success,
        ),
      );
    } else {
      setState(() => _step1ServerError = res.message);
      _showError(res.message);
    }
  }

  Future<void> _verifyRegisterOtp() async {
    final code = _otpCtrl.text.trim();
    if (!RegExp(r'^\d{6}$').hasMatch(code)) {
      _showError('Masukkan kode OTP 6 digit');
      return;
    }
    if (_otpToken == null) {
      _showError('Silakan kirim kode OTP terlebih dahulu');
      return;
    }

    setState(() {
      _verifyingOtp = true;
      _step1ServerError = null;
    });
    final res = await _otpAuthService.verifyRegisterOtp(
      email: _emailCtrl.text.trim(),
      code: code,
      otpToken: _otpToken!,
    );
    if (!mounted) return;
    setState(() => _verifyingOtp = false);

    if (res.success && res.data != null) {
      setState(() {
        _verificationToken = res.data!['verification_token'] as String?;
        _verifiedEmail = _emailCtrl.text.trim().toLowerCase();
      });
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Email berhasil diverifikasi!'),
          backgroundColor: AppColors.success,
        ),
      );
    } else {
      _showError(res.message);
    }
  }

  // ── Google Auth dari Langkah 1 ────────────────────────────────────
  Future<void> _handleGoogleRegister() async {
    final authProvider = context.read<AuthProvider>();
    final outcome = await authProvider.loginWithGoogle();
    if (!mounted) return;

    switch (outcome) {
      case GoogleLoginOutcome.successComplete:
        await showAuthSuccessDialog(
          context,
          title: 'Berhasil Masuk dengan Google!',
          subtitle: 'Selamat datang kembali. Mengalihkan ke Beranda...',
        );
        if (!mounted) return;
        authProvider.clearDeferRedirect();
        context.go('/home');
      case GoogleLoginOutcome.successIncomplete:
        await showAuthSuccessDialog(
          context,
          title: 'Akun Google Terhubung!',
          subtitle: 'Silakan lengkapi data diri Anda terlebih dahulu...',
        );
        if (!mounted) return;
        authProvider.clearDeferRedirect();
        context.go('/complete-profile');
      case GoogleLoginOutcome.canceled:
        break;
      case GoogleLoginOutcome.error:
        _showError(
          authProvider.errorMessage ?? 'Gagal masuk dengan Google.',
        );
    }
  }

  // ── Cek Kode SPPG ────────────────────────────────────────────────
  Future<void> _checkSppgCode() async {
    final code = _sppgCodeCtrl.text.trim().toUpperCase();
    if (code.isEmpty) {
      setState(() => _sppgError = 'Masukkan kode SPPG terlebih dahulu');
      return;
    }
    setState(() {
      _checkingCode = true;
      _sppgError = null;
      _foundSppg = null;
      _schools = [];
      _selectedSchool = null;
      _newInstitution = false;
    });
    try {
      final resp = await DioClient.instance.get(
        '${ApiConstants.sppg}/by-code/$code',
      );
      final data = resp.data['data'] as Map<String, dynamic>;
      final sppg = SppgInfoItem.fromJson(data);
      setState(() => _foundSppg = sppg);
      await _loadSchools(sppg.id);
    } on DioException catch (e) {
      final respData = e.response?.data;
      String? msg;
      if (respData is Map) {
        final msgRaw = respData['message'];
        msg = msgRaw is String ? msgRaw : null;
      }
      setState(
          () => _sppgError = msg ?? 'Kode SPPG tidak ditemukan atau belum aktif');
    } catch (_) {
      setState(() => _sppgError = 'Gagal memverifikasi kode SPPG');
    } finally {
      setState(() => _checkingCode = false);
    }
  }

  Future<void> _loadSchools(String sppgId) async {
    setState(() => _loadingSchools = true);
    try {
      final resp = await DioClient.instance.get(
        ApiConstants.schools,
        queryParameters: {'sppg_id': sppgId},
      );
      final list = (resp.data['data'] as List<dynamic>)
          .map((e) => SchoolChoiceItem.fromJson(e as Map<String, dynamic>))
          .where((s) {
            final lvl = s.level.toLowerCase();
            return _isPosyandu
                ? kHealthLevels.contains(lvl)
                : !kHealthLevels.contains(lvl);
          })
          .toList();
      setState(() => _schools = list);
    } catch (_) {
      setState(() => _schools = []);
    } finally {
      setState(() => _loadingSchools = false);
    }
  }

  // ── Daftar ───────────────────────────────────────────────────────
  Future<void> _handleRegister() async {
    if (!_step4Key.currentState!.validate()) return;

    if (_foundSppg == null) {
      setState(() => _sppgError = 'Verifikasi kode SPPG terlebih dahulu');
      return;
    }
    if (!_newInstitution && _selectedSchool == null) {
      _showError('Pilih lembaga atau tambahkan lembaga baru');
      return;
    }
    if (_newInstitution) {
      if (_instNameCtrl.text.trim().isEmpty) {
        _showError('Nama lembaga wajib diisi');
        return;
      }
      if (!_isPosyandu && _instLevel == null) {
        _showError('Pilih jenjang lembaga');
        return;
      }
    }

    final authProvider = context.read<AuthProvider>();

    Map<String, dynamic>? newInst;
    if (_newInstitution) {
      newInst = {
        'name': _instNameCtrl.text.trim(),
        'level': _isPosyandu ? 'Posyandu' : _instLevel!,
        if (_instCityCtrl.text.trim().isNotEmpty)
          'city': _instCityCtrl.text.trim(),
      };
    }

    final success = await authProvider.register(
      name: _nameCtrl.text.trim(),
      email: _emailCtrl.text.trim(),
      password: _passwordCtrl.text,
      verificationToken: _verificationToken,
      gender: _selectedGender,
      age: int.tryParse(_ageCtrl.text),
      sppgCode: _foundSppg!.kode,
      schoolId: _newInstitution ? null : _selectedSchool?.id,
      newInstitution: newInst,
      className: (_isPosyandu || _classCtrl.text.trim().isEmpty)
          ? null
          : _classCtrl.text.trim(),
      allergies: _allergy.allergyList,
      allergyOther: _allergy.otherOrNull,
      allergyFilled: true,
    );

    if (!mounted) return;

    if (success) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Registrasi berhasil! Silakan login.'),
          backgroundColor: AppColors.success,
        ),
      );
      context.pop();
    } else {
      final err = authProvider.errorMessage ?? 'Registrasi gagal';
      // Jika email duplikat → kembali ke langkah 1
      if (err.toLowerCase().contains('email')) {
        setState(() {
          _step1ServerError = err;
          _currentStep = 0;
        });
        _pageController.animateToPage(
          0,
          duration: const Duration(milliseconds: 300),
          curve: Curves.easeInOut,
        );
      }
      _showError(err);
    }
  }

  void _showError(String msg) {
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(content: Text(msg), backgroundColor: AppColors.error),
    );
  }

  // ── Build ─────────────────────────────────────────────────────────
  @override
  Widget build(BuildContext context) {
    final isLoading = context.watch<AuthProvider>().isLoading;
    return PopScope(
      canPop: _currentStep == 0,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop && _currentStep > 0) _prevStep();
      },
      child: Scaffold(
        appBar: AppBar(
          title: Text('Langkah ${_currentStep + 1} dari $_totalSteps'),
          leading: IconButton(
            onPressed: _prevStep,
            icon: const Icon(Icons.arrow_back_ios_new_rounded),
          ),
        ),
        body: Column(
          children: [
            StepProgressIndicator(current: _currentStep, total: _totalSteps),
            Expanded(
              child: PageView(
                controller: _pageController,
                physics: const NeverScrollableScrollPhysics(),
                children: [
                  _Step1Account(
                    formKey: _step1Key,
                    emailCtrl: _emailCtrl,
                    otpCtrl: _otpCtrl,
                    passwordCtrl: _passwordCtrl,
                    confirmPasswordCtrl: _confirmPasswordCtrl,
                    serverError: _step1ServerError,
                    isLoading: isLoading,
                    otpSent: _otpToken != null,
                    emailVerified: _verificationToken != null,
                    sendingOtp: _sendingOtp,
                    verifyingOtp: _verifyingOtp,
                    onSendOtp: _sendRegisterOtp,
                    onVerifyOtp: _verifyRegisterOtp,
                    onGooglePressed: _handleGoogleRegister,
                  ),
                  ProfileStepForm(
                    formKey: _step2Key,
                    isPosyandu: _isPosyandu,
                    onUserTypeChanged: (v) => setState(() {
                      _isPosyandu = v;
                      _classCtrl.clear();
                    }),
                    nameCtrl: _nameCtrl,
                    selectedGender: _selectedGender,
                    onGenderChanged: (v) =>
                        setState(() => _selectedGender = v),
                    ageCtrl: _ageCtrl,
                    classCtrl: _classCtrl,
                  ),
                  AllergyStepForm(
                    formKey: _step3Key,
                    allergy: _allergy,
                    onAllergyChanged: (v) => setState(() => _allergy = v),
                  ),
                  SppgInstitutionStepForm(
                    formKey: _step4Key,
                    sppgCodeCtrl: _sppgCodeCtrl,
                    foundSppg: _foundSppg,
                    sppgError: _sppgError,
                    checkingCode: _checkingCode,
                    onCheckCode: _checkSppgCode,
                    schools: _schools,
                    loadingSchools: _loadingSchools,
                    selectedSchool: _selectedSchool,
                    onSchoolSelected: (s) => setState(() {
                      _selectedSchool = s;
                      _newInstitution = false;
                    }),
                    newInstitution: _newInstitution,
                    onNewInstitutionToggled: (v) => setState(() {
                      _newInstitution = v;
                      if (v) _selectedSchool = null;
                    }),
                    instNameCtrl: _instNameCtrl,
                    instLevel: _instLevel,
                    onInstLevelChanged: (v) =>
                        setState(() => _instLevel = v),
                    instCityCtrl: _instCityCtrl,
                    isPosyandu: _isPosyandu,
                  ),
                ],
              ),
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(24, 0, 24, 24),
              child: _currentStep < _totalSteps - 1
                  ? CustomButton(label: 'Lanjut', onPressed: _nextStep)
                  : CustomButton(
                      label: 'Daftar',
                      isLoading: isLoading,
                      onPressed: isLoading ? null : _handleRegister,
                    ),
            ),
          ],
        ),
      ),
    );
  }
}

// ─── Langkah 1: Akun ─────────────────────────────────────────────────────────
class _Step1Account extends StatelessWidget {
  final GlobalKey<FormState> formKey;
  final TextEditingController emailCtrl;
  final TextEditingController otpCtrl;
  final TextEditingController passwordCtrl;
  final TextEditingController confirmPasswordCtrl;
  final String? serverError;
  final bool isLoading;
  final bool otpSent;
  final bool emailVerified;
  final bool sendingOtp;
  final bool verifyingOtp;
  final VoidCallback onSendOtp;
  final VoidCallback onVerifyOtp;
  final VoidCallback onGooglePressed;

  const _Step1Account({
    required this.formKey,
    required this.emailCtrl,
    required this.otpCtrl,
    required this.passwordCtrl,
    required this.confirmPasswordCtrl,
    this.serverError,
    required this.isLoading,
    required this.otpSent,
    required this.emailVerified,
    required this.sendingOtp,
    required this.verifyingOtp,
    required this.onSendOtp,
    required this.onVerifyOtp,
    required this.onGooglePressed,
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
            _headerBanner(),
            const SizedBox(height: 24),
            if (serverError != null) ...[
              Container(
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: AppColors.error.withValues(alpha: 0.1),
                  borderRadius: BorderRadius.circular(8),
                  border:
                      Border.all(color: AppColors.error.withValues(alpha: 0.3)),
                ),
                child: Text(
                  serverError!,
                  style: AppTextStyles.bodySmall
                      .copyWith(color: AppColors.error),
                ),
              ),
              const SizedBox(height: 16),
            ],
            const Text('Data Akun', style: AppTextStyles.headlineSmall),
            const SizedBox(height: 4),
            Text(
              'Email dan password untuk masuk ke aplikasi',
              style: AppTextStyles.bodySmall
                  .copyWith(color: AppColors.textSecondary),
            ),
            const SizedBox(height: 20),
            Row(
              crossAxisAlignment: CrossAxisAlignment.end,
              children: [
                Expanded(
                  child: CustomTextField(
                    label: 'Email',
                    hint: 'email@contoh.com',
                    controller: emailCtrl,
                    keyboardType: TextInputType.emailAddress,
                    prefixIcon: const Icon(Icons.email_outlined,
                        color: AppColors.textHint, size: 20),
                    validator: Validators.email,
                  ),
                ),
                const SizedBox(width: 8),
                if (!emailVerified)
                  SizedBox(
                    height: 50,
                    child: ElevatedButton(
                      onPressed: sendingOtp ? null : onSendOtp,
                      style: ElevatedButton.styleFrom(
                        backgroundColor: AppColors.primary,
                        foregroundColor: Colors.white,
                        padding: const EdgeInsets.symmetric(horizontal: 12),
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(10),
                        ),
                      ),
                      child: sendingOtp
                          ? const SizedBox(
                              width: 18,
                              height: 18,
                              child: CircularProgressIndicator(
                                strokeWidth: 2,
                                color: Colors.white,
                              ),
                            )
                          : Text(
                              otpSent ? 'Kirim Ulang' : 'Kirim OTP',
                              style: const TextStyle(
                                fontSize: 13,
                                fontWeight: FontWeight.w600,
                              ),
                            ),
                    ),
                  ),
              ],
            ),
            if (emailVerified) ...[
              const SizedBox(height: 10),
              Container(
                padding:
                    const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                decoration: BoxDecoration(
                  color: AppColors.success.withValues(alpha: 0.1),
                  borderRadius: BorderRadius.circular(10),
                  border: Border.all(
                      color: AppColors.success.withValues(alpha: 0.35)),
                ),
                child: Row(
                  children: [
                    const Icon(Icons.verified_rounded,
                        color: AppColors.success, size: 18),
                    const SizedBox(width: 8),
                    Text(
                      'Email terverifikasi',
                      style: AppTextStyles.bodySmall.copyWith(
                        color: AppColors.success,
                        fontWeight: FontWeight.w600,
                      ),
                    ),
                  ],
                ),
              ),
            ] else if (otpSent) ...[
              const SizedBox(height: 12),
              Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Expanded(
                    child: TextFormField(
                      controller: otpCtrl,
                      keyboardType: TextInputType.number,
                      maxLength: 6,
                      inputFormatters: [FilteringTextInputFormatter.digitsOnly],
                      decoration: const InputDecoration(
                        labelText: 'Kode OTP (6 Digit)',
                        hintText: 'Masukkan kode dari email',
                        counterText: '',
                        prefixIcon: Icon(Icons.pin_outlined,
                            color: AppColors.textHint, size: 20),
                      ),
                    ),
                  ),
                  const SizedBox(width: 8),
                  Padding(
                    padding: const EdgeInsets.only(top: 4),
                    child: SizedBox(
                      height: 48,
                      child: ElevatedButton(
                        onPressed: verifyingOtp ? null : onVerifyOtp,
                        style: ElevatedButton.styleFrom(
                          backgroundColor: AppColors.primary,
                          foregroundColor: Colors.white,
                          padding: const EdgeInsets.symmetric(horizontal: 14),
                          shape: RoundedRectangleBorder(
                            borderRadius: BorderRadius.circular(10),
                          ),
                        ),
                        child: verifyingOtp
                            ? const SizedBox(
                                width: 18,
                                height: 18,
                                child: CircularProgressIndicator(
                                  strokeWidth: 2,
                                  color: Colors.white,
                                ),
                              )
                            : const Text('Verifikasi',
                                style: TextStyle(fontWeight: FontWeight.w600)),
                      ),
                    ),
                  ),
                ],
              ),
            ],
            const SizedBox(height: 16),
            CustomTextField(
              label: 'Password',
              hint: 'Minimal 8 karakter',
              controller: passwordCtrl,
              isPassword: true,
              prefixIcon: const Icon(Icons.lock_outline,
                  color: AppColors.textHint, size: 20),
              validator: Validators.password,
            ),
            const SizedBox(height: 16),
            CustomTextField(
              label: 'Konfirmasi Password',
              hint: 'Ulangi password',
              controller: confirmPasswordCtrl,
              isPassword: true,
              prefixIcon: const Icon(Icons.lock_outline,
                  color: AppColors.textHint, size: 20),
              validator: (v) =>
                  Validators.confirmPassword(v, passwordCtrl.text),
            ),
            const SizedBox(height: 20),
            GoogleContinueSection(
              isLoading: isLoading,
              onPressed: onGooglePressed,
            ),
          ],
        ),
      ),
    );
  }
}

Widget _headerBanner() => Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        gradient: const LinearGradient(colors: AppColors.primaryGradient),
        borderRadius: BorderRadius.circular(16),
      ),
      child: Row(
        children: [
          const AppLogo(size: 56),
          const SizedBox(width: 16),
          Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text('MBG Nutrition',
                  style: AppTextStyles.headlineSmall
                      .copyWith(color: Colors.white)),
              Text('Daftarkan akun baru Anda',
                  style: AppTextStyles.bodySmall
                      .copyWith(color: Colors.white70)),
            ],
          ),
        ],
      ),
    );
