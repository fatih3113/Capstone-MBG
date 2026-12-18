import 'dart:io';
import 'package:flutter/foundation.dart';
import '../data/models/school_model.dart';
import '../data/models/sppg_model.dart';
import '../data/models/user_model.dart';
import '../data/services/auth_service.dart';

enum AuthStatus { initial, loading, authenticated, unauthenticated, error }

enum GoogleLoginOutcome {
  successComplete,
  successIncomplete,
  canceled,
  error,
}

class AuthProvider extends ChangeNotifier {
  final AuthService _authService;

  AuthProvider(this._authService);

  AuthStatus _status = AuthStatus.initial;
  UserModel? _user;
  String? _errorMessage;
  bool _deferRedirect = false;

  AuthStatus get status => _status;
  UserModel? get user => _user;
  String? get errorMessage => _errorMessage;
  bool get deferRedirect => _deferRedirect;
  bool get isAuthenticated => _status == AuthStatus.authenticated;
  bool get isLoading => _status == AuthStatus.loading;
  bool get isSchoolPic => _user?.isSchoolPic ?? false;
  String get defaultHomeRoute => isSchoolPic ? '/pic' : '/home';
  bool get isProfileComplete => _user?.profileComplete ?? false;
  String get userName => _user?.name ?? 'Pengguna';

  void clearDeferRedirect() {
    _deferRedirect = false;
  }

  Future<void> checkAuthStatus() async {
    _status = AuthStatus.loading;
    notifyListeners();

    final cachedUser = await _authService.getCachedUser();
    if (cachedUser != null) {
      _user = cachedUser;
      _status = AuthStatus.authenticated;
    } else {
      _status = AuthStatus.unauthenticated;
    }
    notifyListeners();
  }

  Future<bool> login({required String email, required String password}) async {
    _status = AuthStatus.loading;
    _errorMessage = null;
    notifyListeners();

    final response = await _authService.login(email: email, password: password);

    if (response.success && response.data != null) {
      final rawUser = response.data!['user'] as Map<String, dynamic>?;
      if (rawUser != null) {
        final userData = Map<String, dynamic>.from(rawUser);
        if (!userData.containsKey('profile_complete') &&
            response.data!['profile_complete'] is bool) {
          userData['profile_complete'] = response.data!['profile_complete'];
        }
        _user = UserModel.fromJson(userData);
        await _authService.cacheUser(_user!);
      }
      _status = AuthStatus.authenticated;
      notifyListeners();
      return true;
    } else {
      _status = AuthStatus.error;
      _errorMessage = response.message;
      notifyListeners();
      return false;
    }
  }

  /// Login atau register menggunakan akun Google.
  Future<GoogleLoginOutcome> loginWithGoogle({bool deferRedirect = true}) async {
    _status = AuthStatus.loading;
    _errorMessage = null;
    notifyListeners();

    final result = await _authService.loginWithGoogle();
    if (result.canceled) {
      _deferRedirect = false;
      _status = AuthStatus.unauthenticated;
      notifyListeners();
      return GoogleLoginOutcome.canceled;
    }

    final response = result.response;
    if (response != null && response.success && response.data != null) {
      final rawUser = response.data!['user'] as Map<String, dynamic>?;
      final topLevelComplete = response.data!['profile_complete'] as bool?;
      if (rawUser != null) {
        final userData = Map<String, dynamic>.from(rawUser);
        if (!userData.containsKey('profile_complete') &&
            topLevelComplete != null) {
          userData['profile_complete'] = topLevelComplete;
        }
        _user = UserModel.fromJson(userData);
        await _authService.cacheUser(_user!);
      }
      _deferRedirect = deferRedirect;
      _status = AuthStatus.authenticated;
      notifyListeners();

      final complete = topLevelComplete ?? _user?.profileComplete ?? false;
      return complete
          ? GoogleLoginOutcome.successComplete
          : GoogleLoginOutcome.successIncomplete;
    }

    _deferRedirect = false;
    _status = AuthStatus.error;
    _errorMessage = response?.message ?? 'Login dengan Google gagal.';
    notifyListeners();
    return GoogleLoginOutcome.error;
  }

  /// Melengkapi profil pengguna yang masuk lewat Google.
  Future<bool> completeGoogleProfile({
    required String name,
    required String gender,
    required int age,
    required String sppgCode,
    String? schoolId,
    Map<String, dynamic>? newInstitution,
    String? className,
    required List<String> allergies,
    String? allergyOther,
  }) async {
    _status = AuthStatus.loading;
    _errorMessage = null;
    notifyListeners();

    final response = await _authService.completeGoogleProfile(
      name: name,
      gender: gender,
      age: age,
      sppgCode: sppgCode,
      schoolId: schoolId,
      newInstitution: newInstitution,
      className: className,
      allergies: allergies,
      allergyOther: allergyOther,
    );

    if (response.success && response.data != null) {
      final raw = response.data!;
      final rawUser = raw['user'] is Map
          ? Map<String, dynamic>.from(raw['user'] as Map)
          : Map<String, dynamic>.from(raw);
      if (!rawUser.containsKey('profile_complete')) {
        rawUser['profile_complete'] = raw['profile_complete'] ?? true;
      }
      _user = UserModel.fromJson(rawUser);
      await _authService.cacheUser(_user!);
      _status = AuthStatus.authenticated;
      notifyListeners();
      return true;
    }

    _status = AuthStatus.authenticated;
    _errorMessage = response.message;
    notifyListeners();
    return false;
  }

  Future<bool> register({
    required String name,
    required String email,
    required String password,
    String? verificationToken,
    String? gender,
    int? age,
    String? sppgId,
    String? sppgCode,
    Map<String, dynamic>? newInstitution,
    String? schoolId,
    String? className,
    List<String>? allergies,
    String? allergyOther,
    bool? allergyFilled,
  }) async {
    _status = AuthStatus.loading;
    _errorMessage = null;
    notifyListeners();

    final response = await _authService.register(
      name: name,
      email: email,
      password: password,
      verificationToken: verificationToken,
      gender: gender,
      age: age,
      sppgId: sppgId,
      sppgCode: sppgCode,
      newInstitution: newInstitution,
      schoolId: schoolId,
      className: className,
      allergies: allergies,
      allergyOther: allergyOther,
      allergyFilled: allergyFilled,
    );

    if (response.success) {
      _status = AuthStatus.unauthenticated;
      notifyListeners();
      return true;
    } else {
      _status = AuthStatus.error;
      _errorMessage = response.message;
      notifyListeners();
      return false;
    }
  }

  Future<void> logout() async {
    await _authService.logout();
    _deferRedirect = false;
    _user = null;
    _status = AuthStatus.unauthenticated;
    notifyListeners();
  }

  /// Simpan alergi ke server, lalu perbarui data & cache lokal.
  /// Mengembalikan null jika berhasil, atau pesan error jika gagal.
  /// (Sengaja tidak mengubah [status] agar layar lain tidak ikut berkedip.)
  Future<String?> updateAllergies({
    required List<String> allergies,
    String? allergyOther,
  }) async {
    final current = _user;
    if (current == null) {
      return 'Sesi tidak ditemukan. Silakan login kembali.';
    }

    final response = await _authService.updateAllergies(
      allergies: allergies,
      allergyOther: allergyOther,
    );
    if (!response.success) return response.message;

    // Pakai nilai yang dikonfirmasi server; jika tidak ada, pakai yang dikirim
    final data = response.data ?? const <String, dynamic>{};
    final savedAllergies = (data['allergies'] as List<dynamic>?)
            ?.map((e) => e.toString())
            .toList() ??
        allergies;
    final savedOther = data.containsKey('allergy_other')
        ? data['allergy_other'] as String?
        : allergyOther;

    updateUser(current.withAllergy(
      allergies: savedAllergies,
      allergyOther: savedOther,
    ));
    return null;
  }

  /// Simpan seluruh profil ke server, lalu perbarui data & cache lokal
  /// supaya dashboard admin ikut menerima perubahan.
  /// Mengembalikan null jika berhasil, atau pesan error jika gagal.
  Future<String?> updateProfile({
    required String name,
    int? age,
    String? gender,
    String? className,
    SchoolModel? school,
    SppgModel? sppg,
    String? sppgId,
    List<String>? allergies,
    String? allergyOther,
  }) async {
    final current = _user;
    if (current == null) {
      return 'Sesi tidak ditemukan. Silakan login kembali.';
    }

    final response = await _authService.updateProfile(
      name: name,
      age: age,
      gender: gender,
      className: className,
      schoolId: school?.id,
      sppgId: sppg?.id ?? sppgId,
      allergies: allergies,
      allergyOther: allergyOther,
    );
    if (!response.success) return response.message;

    // Server bisa membungkus user di key 'user' atau langsung di data
    final raw = response.data ?? const <String, dynamic>{};
    final data = raw['user'] is Map
        ? Map<String, dynamic>.from(raw['user'] as Map)
        : raw;

    var updated = current.copyWith(
      name: data['name'] as String? ?? name,
      age: data['age'] is int ? data['age'] as int : age,
      gender: data['gender'] as String? ?? gender,
      className: data['class'] as String? ?? className,
      schoolId: data['school_id']?.toString() ?? school?.id,
      schoolName: data['school_name'] as String? ?? school?.name,
      schoolLevel: data['school_level'] as String? ?? school?.level,
      sppgId: data['sppg_id']?.toString() ?? sppg?.id ?? sppgId,
      sppgName: data['sppg_name'] as String? ?? sppg?.nama,
      provinsi: data['provinsi'] as String? ?? sppg?.provinsi,
      kabupatenKota: data['kabupaten_kota'] as String? ?? sppg?.kabupatenKota,
    );

    if (allergies != null) {
      final savedAllergies = (data['allergies'] as List<dynamic>?)
              ?.map((e) => e.toString())
              .toList() ??
          allergies;
      final savedOther = data.containsKey('allergy_other')
          ? data['allergy_other'] as String?
          : allergyOther;
      updated = updated.withAllergy(
        allergies: savedAllergies,
        allergyOther: savedOther,
      );
    }

    updateUser(updated);
    return null;
  }

  // ─── UPLOAD FOTO PROFIL ───────────────────────────────────────────
  Future<String?> uploadProfilePhoto(File file) async {
    final current = _user;
    if (current == null) return 'Sesi tidak ditemukan. Silakan login kembali.';

    final response = await _authService.uploadProfilePhoto(file);
    if (!response.success) {
      return response.message;
    }

    final raw = response.data ?? const <String, dynamic>{};
    final data = raw['user'] is Map
        ? Map<String, dynamic>.from(raw['user'] as Map)
        : raw;
    final newUrl = (data['profile_image_url'] ?? data['profileImageUrl']) as String? ??
        (raw['profile_image_url'] as String?);

    if (newUrl != null && newUrl.isNotEmpty) {
      final updated = current.copyWith(profileImageUrl: newUrl);
      updateUser(updated);
    }
    return null;
  }

  void updateUser(UserModel updatedUser) {
    _user = updatedUser;
    _authService.cacheUser(updatedUser);
    notifyListeners();
  }

  void clearError() {
    _errorMessage = null;
    if (_status == AuthStatus.error) {
      _status = AuthStatus.unauthenticated;
    }
    notifyListeners();
  }
}