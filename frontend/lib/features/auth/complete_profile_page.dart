// Halaman Lengkapi Data: wajib diisi oleh pengguna yang masuk melalui Google
// apabila profil (data diri, alergi, SPPG & lembaga) belum lengkap.

import 'package:dio/dio.dart';
import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:provider/provider.dart';
import '../../core/constants/api_constants.dart';
import '../../core/network/dio_client.dart';
import '../../core/theme/app_colors.dart';
import '../../providers/auth_provider.dart';
import '../../shared/widgets/allergy_selector.dart';
import '../../shared/widgets/custom_button.dart';
import 'widgets/registration_steps.dart';

class CompleteProfilePage extends StatefulWidget {
  const CompleteProfilePage({super.key});

  @override
  State<CompleteProfilePage> createState() => _CompleteProfilePageState();
}

class _CompleteProfilePageState extends State<CompleteProfilePage> {
  final _pageController = PageController();
  int _currentStep = 0;
  static const int _totalSteps = 3;

  // ── Langkah 1: Data Diri ──────────────────────────────────────────
  final _step1Key = GlobalKey<FormState>();
  bool _isPosyandu = false;
  late final TextEditingController _nameCtrl;
  String? _selectedGender;
  final _ageCtrl = TextEditingController();
  final _classCtrl = TextEditingController();

  // ── Langkah 2: Alergi ─────────────────────────────────────────────
  final _step2Key = GlobalKey<FormState>();
  AllergySelection _allergy = const AllergySelection.empty();

  // ── Langkah 3: SPPG & Lembaga ────────────────────────────────────
  final _step3Key = GlobalKey<FormState>();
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
    final user = context.read<AuthProvider>().user;
    _nameCtrl = TextEditingController(text: user?.name ?? '');
    if (user?.gender == 'L' || user?.gender == 'P') {
      _selectedGender = user?.gender;
    }
    if (user?.age != null) {
      _ageCtrl.text = user!.age.toString();
    }
    if (user?.className != null) {
      _classCtrl.text = user!.className!;
    }
  }

  @override
  void dispose() {
    _pageController.dispose();
    _nameCtrl.dispose();
    _ageCtrl.dispose();
    _classCtrl.dispose();
    _sppgCodeCtrl.dispose();
    _instNameCtrl.dispose();
    _instCityCtrl.dispose();
    super.dispose();
  }

  void _nextStep() {
    final keys = [_step1Key, _step2Key, _step3Key];
    if (!keys[_currentStep].currentState!.validate()) return;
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
    }
  }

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

  Future<void> _handleComplete() async {
    if (!_step3Key.currentState!.validate()) return;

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
    final age = int.tryParse(_ageCtrl.text.trim());
    if (_selectedGender == null || age == null) {
      _showError('Lengkapi data diri Anda terlebih dahulu');
      return;
    }

    Map<String, dynamic>? newInst;
    if (_newInstitution) {
      newInst = {
        'name': _instNameCtrl.text.trim(),
        'level': _isPosyandu ? 'Posyandu' : _instLevel!,
        if (_instCityCtrl.text.trim().isNotEmpty)
          'city': _instCityCtrl.text.trim(),
      };
    }

    final authProvider = context.read<AuthProvider>();
    final success = await authProvider.completeGoogleProfile(
      name: _nameCtrl.text.trim(),
      gender: _selectedGender!,
      age: age,
      sppgCode: _foundSppg!.kode,
      schoolId: _newInstitution ? null : _selectedSchool?.id,
      newInstitution: newInst,
      className: (_isPosyandu || _classCtrl.text.trim().isEmpty)
          ? null
          : _classCtrl.text.trim(),
      allergies: _allergy.allergyList,
      allergyOther: _allergy.otherOrNull,
    );

    if (!mounted) return;

    if (success) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Data berhasil dilengkapi! Selamat datang 👋'),
          backgroundColor: AppColors.success,
        ),
      );
      context.go('/home');
    } else {
      _showError(
        authProvider.errorMessage ?? 'Gagal menyimpan data. Silakan coba lagi.',
      );
    }
  }

  Future<void> _handleLogout() async {
    await context.read<AuthProvider>().logout();
    if (!mounted) return;
    context.go('/login');
  }

  void _showError(String msg) {
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(content: Text(msg), backgroundColor: AppColors.error),
    );
  }

  @override
  Widget build(BuildContext context) {
    final isLoading = context.watch<AuthProvider>().isLoading;
    return PopScope(
      canPop: false,
      onPopInvokedWithResult: (didPop, _) {
        if (!didPop && _currentStep > 0) _prevStep();
      },
      child: Scaffold(
        appBar: AppBar(
          title: const Text('Lengkapi Data'),
          leading: _currentStep > 0
              ? IconButton(
                  onPressed: _prevStep,
                  icon: const Icon(Icons.arrow_back_ios_new_rounded),
                )
              : null,
          automaticallyImplyLeading: false,
          actions: [
            TextButton(
              onPressed: isLoading ? null : _handleLogout,
              child: const Text('Keluar'),
            ),
          ],
        ),
        body: Column(
          children: [
            StepProgressIndicator(current: _currentStep, total: _totalSteps),
            Expanded(
              child: PageView(
                controller: _pageController,
                physics: const NeverScrollableScrollPhysics(),
                children: [
                  ProfileStepForm(
                    formKey: _step1Key,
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
                    formKey: _step2Key,
                    allergy: _allergy,
                    onAllergyChanged: (v) => setState(() => _allergy = v),
                  ),
                  SppgInstitutionStepForm(
                    formKey: _step3Key,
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
                      onPressed: isLoading ? null : _handleComplete,
                    ),
            ),
          ],
        ),
      ),
    );
  }
}
