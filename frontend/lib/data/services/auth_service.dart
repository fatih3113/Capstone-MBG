import 'dart:convert';
import 'dart:io';
import 'package:dio/dio.dart';
import 'package:flutter/services.dart';
import 'package:google_sign_in/google_sign_in.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../../core/constants/api_constants.dart';
import '../../core/constants/app_constants.dart';
import '../../core/network/api_response.dart';
import '../../core/network/dio_client.dart';
import '../dummy/dummy_data.dart';
import '../models/user_model.dart';

class GoogleAuthResult {
  final bool canceled;
  final ApiResponse<Map<String, dynamic>>? response;

  const GoogleAuthResult.canceled()
      : canceled = true,
        response = null;

  const GoogleAuthResult.completed(this.response) : canceled = false;
}

/// Authentication service.
/// Uses mock data when USE_MOCK = true.
/// Toggle to false and set real base URL for production.
class AuthService {
  static const bool _useMock = false; // Toggle for production

  final GoogleSignIn _googleSignIn = GoogleSignIn(
    scopes: const ['email', 'profile'],
    serverClientId: ApiConstants.googleServerClientId.isNotEmpty
        ? ApiConstants.googleServerClientId
        : null,
  );

  // ─── LOGIN ────────────────────────────────────────────────────────
  Future<ApiResponse<Map<String, dynamic>>> login({
    required String email,
    required String password,
  }) async {
    if (_useMock) return _mockLogin(email, password);

    try {
      final response = await DioClient.instance.post(
        ApiConstants.login,
        data: {'email': email, 'password': password},
      );
      final apiResponse = ApiResponse.fromJson(
        response.data,
        (data) => data as Map<String, dynamic>,
      );
      // Simpan token ke SharedPreferences agar request berikutnya terautentikasi
      if (apiResponse.success && apiResponse.data != null) {
        final token = apiResponse.data!['token'] as String?;
        if (token != null && token.isNotEmpty) {
          final prefs = await SharedPreferences.getInstance();
          await prefs.setString(AppConstants.keyToken, token);
        }
      }
      return apiResponse;
    } on DioException catch (e) {
      // Ambil pesan error dari response backend jika ada
      final backendMessage = e.response?.data is Map
          ? (e.response!.data as Map)['message'] as String?
          : null;
      return ApiResponse.error(
        message: backendMessage ?? e.message ?? 'Login gagal. Periksa email dan password.',
      );
    } catch (e) {
      return ApiResponse.error(message: 'Terjadi kesalahan. Silakan coba lagi.');
    }
  }

  // ─── GOOGLE AUTH ──────────────────────────────────────────────────
  Future<GoogleAuthResult> loginWithGoogle() async {
    try {
      final account = await _googleSignIn.signIn();
      if (account == null) {
        return const GoogleAuthResult.canceled();
      }

      final auth = await account.authentication;
      final idToken = auth.idToken;
      if (idToken == null || idToken.isEmpty) {
        return GoogleAuthResult.completed(
          ApiResponse.error(
            message:
                'Token Google tidak tersedia. Pastikan GOOGLE_SERVER_CLIENT_ID sudah dikonfigurasi.',
          ),
        );
      }

      final response = await DioClient.instance.post(
        ApiConstants.authGoogle,
        data: {'id_token': idToken},
      );
      final apiResponse = ApiResponse.fromJson(
        response.data,
        (data) => data as Map<String, dynamic>,
      );

      if (apiResponse.success && apiResponse.data != null) {
        final token = apiResponse.data!['token'] as String?;
        if (token != null && token.isNotEmpty) {
          final prefs = await SharedPreferences.getInstance();
          await prefs.setString(AppConstants.keyToken, token);
        }
      }

      return GoogleAuthResult.completed(apiResponse);
    } on PlatformException catch (e) {
      final code = e.code.toLowerCase();
      if (code == 'sign_in_canceled' || code == 'canceled') {
        return const GoogleAuthResult.canceled();
      }
      if (code == 'network_error') {
        return GoogleAuthResult.completed(
          ApiResponse.error(
            message:
                'Gagal terhubung ke layanan Google. Periksa koneksi internet Anda.',
          ),
        );
      }
      return GoogleAuthResult.completed(
        ApiResponse.error(
          message: 'Gagal masuk dengan Google. Silakan coba lagi.',
        ),
      );
    } on DioException catch (e) {
      if (e.type == DioExceptionType.connectionTimeout ||
          e.type == DioExceptionType.receiveTimeout ||
          e.type == DioExceptionType.connectionError) {
        return GoogleAuthResult.completed(
          ApiResponse.error(
            message:
                'Gagal terhubung ke server. Periksa koneksi internet Anda.',
          ),
        );
      }
      return GoogleAuthResult.completed(
        ApiResponse.error(
          message:
              _backendMessage(e) ?? 'Login dengan Google gagal. Silakan coba lagi.',
        ),
      );
    } catch (_) {
      return GoogleAuthResult.completed(
        ApiResponse.error(
          message: 'Terjadi kesalahan saat masuk dengan Google. Silakan coba lagi.',
        ),
      );
    }
  }

  // ─── LENGKAPI DATA GOOGLE ─────────────────────────────────────────
  Future<ApiResponse<Map<String, dynamic>>> completeGoogleProfile({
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
    try {
      final response = await DioClient.instance.post(
        ApiConstants.authGoogleComplete,
        data: {
          'name': name,
          'gender': gender,
          'age': age,
          'sppg_code': sppgCode,
          if (schoolId != null) 'school_id': schoolId,
          if (newInstitution != null) 'new_institution': newInstitution,
          if (className != null && className.isNotEmpty) 'class': className,
          'allergies': allergies,
          'allergy_other': allergyOther,
          'allergy_filled': true,
        },
      );
      return ApiResponse.fromJson(
        response.data,
        (data) => data is Map
            ? Map<String, dynamic>.from(data)
            : <String, dynamic>{},
      );
    } on DioException catch (e) {
      if (e.type == DioExceptionType.connectionTimeout ||
          e.type == DioExceptionType.receiveTimeout ||
          e.type == DioExceptionType.connectionError) {
        return ApiResponse.error(
          message: 'Gagal terhubung ke server. Periksa koneksi internet Anda.',
        );
      }
      return ApiResponse.error(
        message:
            _backendMessage(e) ?? e.message ?? 'Gagal menyimpan data profil.',
      );
    } catch (_) {
      return ApiResponse.error(
        message: 'Terjadi kesalahan. Silakan coba lagi.',
      );
    }
  }

  // ─── LUPA PASSWORD & RESET PASSWORD ──────────────────────────────
  Future<ApiResponse<void>> forgotPassword({required String email}) async {
    try {
      final response = await DioClient.instance.post(
        ApiConstants.forgotPassword,
        data: {'email': email.trim()},
      );
      return ApiResponse.fromJson(response.data, (_) {});
    } on DioException catch (e) {
      if (e.type == DioExceptionType.connectionTimeout ||
          e.type == DioExceptionType.receiveTimeout ||
          e.type == DioExceptionType.connectionError) {
        return ApiResponse.error(
          message: 'Gagal terhubung ke server. Periksa koneksi internet Anda.',
        );
      }
      return ApiResponse.error(
        message:
            _backendMessage(e) ?? 'Gagal mengirim permintaan reset password.',
      );
    } catch (_) {
      return ApiResponse.error(
        message: 'Terjadi kesalahan. Silakan coba lagi.',
      );
    }
  }

  Future<ApiResponse<void>> resetPassword({
    required String email,
    required String code,
    required String newPassword,
  }) async {
    try {
      final response = await DioClient.instance.post(
        ApiConstants.resetPassword,
        data: {
          'email': email.trim(),
          'code': code.trim(),
          'new_password': newPassword,
        },
      );
      return ApiResponse.fromJson(response.data, (_) {});
    } on DioException catch (e) {
      if (e.type == DioExceptionType.connectionTimeout ||
          e.type == DioExceptionType.receiveTimeout ||
          e.type == DioExceptionType.connectionError) {
        return ApiResponse.error(
          message: 'Gagal terhubung ke server. Periksa koneksi internet Anda.',
        );
      }
      return ApiResponse.error(
        message: _backendMessage(e) ?? 'Gagal mengubah password.',
      );
    } catch (_) {
      return ApiResponse.error(
        message: 'Terjadi kesalahan. Silakan coba lagi.',
      );
    }
  }

  // ─── REGISTER OTP (LANGKAH 1) ─────────────────────────────────────
  Future<ApiResponse<Map<String, dynamic>>> sendRegisterOtp({
    required String email,
  }) async {
    try {
      final response = await DioClient.instance.post(
        ApiConstants.registerSendOtp,
        data: {'email': email.trim()},
      );
      return ApiResponse.fromJson(
        response.data,
        (data) => data is Map
            ? Map<String, dynamic>.from(data)
            : <String, dynamic>{},
      );
    } on DioException catch (e) {
      if (e.type == DioExceptionType.connectionTimeout ||
          e.type == DioExceptionType.receiveTimeout ||
          e.type == DioExceptionType.connectionError) {
        return ApiResponse.error(
          message: 'Gagal terhubung ke server. Periksa koneksi internet Anda.',
        );
      }
      return ApiResponse.error(
        message: _backendMessage(e) ?? 'Gagal mengirim kode OTP.',
      );
    } catch (_) {
      return ApiResponse.error(
        message: 'Terjadi kesalahan. Silakan coba lagi.',
      );
    }
  }

  Future<ApiResponse<Map<String, dynamic>>> verifyRegisterOtp({
    required String email,
    required String code,
    required String otpToken,
  }) async {
    try {
      final response = await DioClient.instance.post(
        ApiConstants.registerVerifyOtp,
        data: {
          'email': email.trim(),
          'code': code.trim(),
          'otp_token': otpToken,
        },
      );
      return ApiResponse.fromJson(
        response.data,
        (data) => data is Map
            ? Map<String, dynamic>.from(data)
            : <String, dynamic>{},
      );
    } on DioException catch (e) {
      if (e.type == DioExceptionType.connectionTimeout ||
          e.type == DioExceptionType.receiveTimeout ||
          e.type == DioExceptionType.connectionError) {
        return ApiResponse.error(
          message: 'Gagal terhubung ke server. Periksa koneksi internet Anda.',
        );
      }
      return ApiResponse.error(
        message: _backendMessage(e) ?? 'Verifikasi kode OTP gagal.',
      );
    } catch (_) {
      return ApiResponse.error(
        message: 'Terjadi kesalahan. Silakan coba lagi.',
      );
    }
  }

  // ─── REGISTER ─────────────────────────────────────────────────────
  Future<ApiResponse<UserModel>> register({
    required String name,
    required String email,
    required String password,
    String? verificationToken,
    String? schoolId,
    String? sppgId,
    String? sppgCode,
    Map<String, dynamic>? newInstitution,
    String? className,
    String? gender,
    int? age,
    List<String>? allergies,
    String? allergyOther,
    bool? allergyFilled,
  }) async {
    if (_useMock) return _mockRegister(name, email);

    try {
      final response = await DioClient.instance.post(
        ApiConstants.register,
        data: {
          'name': name,
          'email': email,
          'password': password,
          if (verificationToken != null && verificationToken.isNotEmpty)
            'verification_token': verificationToken,
          if (schoolId != null) 'school_id': schoolId,
          if (sppgId != null) 'sppg_id': sppgId,
          if (sppgCode != null) 'sppg_code': sppgCode,
          if (newInstitution != null) 'new_institution': newInstitution,
          'class': className,
          'gender': gender,
          'age': age,
          'allergies': allergies,
          'allergy_other': allergyOther,
          'allergy_filled': allergyFilled,
        },
      );
      return ApiResponse.fromJson(
        response.data,
        (data) => UserModel.fromJson(data as Map<String, dynamic>),
      );
    } on DioException catch (e) {
      // Tampilkan pesan dari backend (mis. validasi alergi) jika ada
      return ApiResponse.error(
        message: _backendMessage(e) ?? e.message ?? 'Registrasi gagal.',
      );
    } catch (e) {
      return ApiResponse.error(message: e.toString());
    }
  }

  // ─── UPDATE ALERGI ────────────────────────────────────────────────
  /// Simpan data alergi pemilik akun ke server (PUT /users/profile/update).
  /// Respons berisi `allergies`, `allergy_other`, `allergy_filled`.
  Future<ApiResponse<Map<String, dynamic>>> updateAllergies({
    required List<String> allergies,
    String? allergyOther,
  }) async {
    final payload = {
      'allergies': allergies,
      'allergy_other': allergyOther,
      'allergy_filled': true,
    };
    if (_useMock) {
      return ApiResponse.success(
        data: payload,
        message: 'Profil berhasil diperbarui',
      );
    }

    try {
      final response = await DioClient.instance.put(
        ApiConstants.updateProfile,
        data: payload,
      );
      return ApiResponse.fromJson(
        response.data,
        (data) => data as Map<String, dynamic>,
      );
    } on DioException catch (e) {
      return ApiResponse.error(
        message: _backendMessage(e) ??
            e.message ??
            'Gagal menyimpan data alergi. Coba lagi.',
      );
    } catch (e) {
      return ApiResponse.error(message: 'Terjadi kesalahan. Silakan coba lagi.');
    }
  }

  // ─── UPDATE PROFIL LENGKAP ────────────────────────────────────────
  /// Simpan profil (nama, umur, gender, kelas, sekolah, SPPG, alergi)
  /// ke server lewat PUT /users/profile/update.
  /// Data dikirim dengan key yang sama seperti saat register.
  Future<ApiResponse<Map<String, dynamic>>> updateProfile({
    required String name,
    int? age,
    String? gender,
    String? className,
    String? schoolId,
    String? sppgId,
    List<String>? allergies,
    String? allergyOther,
  }) async {
    final payload = <String, dynamic>{
      'name': name,
      'age': age,
      'gender': gender,
      'class': className,
      if (schoolId != null) 'school_id': schoolId,
      if (sppgId != null) 'sppg_id': sppgId,
      if (allergies != null) ...{
        'allergies': allergies,
        'allergy_other': allergyOther,
        'allergy_filled': true,
      },
    };
    if (_useMock) {
      return ApiResponse.success(
        data: payload,
        message: 'Profil berhasil diperbarui',
      );
    }

    try {
      final response = await DioClient.instance.put(
        ApiConstants.updateProfile,
        data: payload,
      );
      return ApiResponse.fromJson(
        response.data,
        (data) => data is Map
            ? Map<String, dynamic>.from(data)
            : <String, dynamic>{},
      );
    } on DioException catch (e) {
      return ApiResponse.error(
        message: _backendMessage(e) ??
            e.message ??
            'Gagal menyimpan profil. Coba lagi.',
      );
    } catch (e) {
      return ApiResponse.error(message: 'Terjadi kesalahan. Silakan coba lagi.');
    }
  }

  // ─── UPLOAD FOTO PROFIL ───────────────────────────────────────────
  /// Mengunggah berkas foto profil ke server (POST /users/profile/photo).
  Future<ApiResponse<Map<String, dynamic>>> uploadProfilePhoto(File file) async {
    if (_useMock) {
      await Future.delayed(const Duration(milliseconds: 800));
      return ApiResponse.success(
        data: {'profile_image_url': 'https://picsum.photos/200'},
        message: 'Foto profil berhasil diperbarui',
      );
    }

    try {
      final fileName = file.path.split(Platform.pathSeparator).last;
      final formData = FormData.fromMap({
        'profile_image': await MultipartFile.fromFile(
          file.path,
          filename: fileName,
        ),
      });

      final response = await DioClient.instance.post(
        ApiConstants.uploadProfilePhoto,
        data: formData,
      );

      return ApiResponse.fromJson(
        response.data,
        (data) => data is Map ? Map<String, dynamic>.from(data) : <String, dynamic>{},
      );
    } on DioException catch (e) {
      return ApiResponse.error(
        message: _backendMessage(e) ?? e.message ?? 'Gagal mengunggah foto profil.',
      );
    } catch (e) {
      return ApiResponse.error(message: 'Terjadi kesalahan saat mengunggah foto.');
    }
  }

  /// Ambil pesan error dari body respons backend (jika ada).
  String? _backendMessage(DioException e) {
    final data = e.response?.data;
    if (data is Map && data['message'] is String) {
      return data['message'] as String;
    }
    return null;
  }

  // ─── LOGOUT ───────────────────────────────────────────────────────
  Future<void> logout() async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove(AppConstants.keyToken);
    await prefs.remove(AppConstants.keyUser);
    try {
      await _googleSignIn.signOut();
    } catch (_) {}
    if (!_useMock) {
      try {
        await DioClient.instance.post(ApiConstants.logout);
      } catch (_) {}
    }
  }

  // ─── GET CACHED USER ──────────────────────────────────────────────
  Future<UserModel?> getCachedUser() async {
    final prefs = await SharedPreferences.getInstance();
    final json = prefs.getString(AppConstants.keyUser);
    if (json != null) {
      return UserModel.fromJson(jsonDecode(json) as Map<String, dynamic>);
    }
    return null;
  }

  Future<void> cacheUser(UserModel user) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(AppConstants.keyUser, jsonEncode(user.toJson()));
  }

  bool isLoggedIn(String? token) => token != null && token.isNotEmpty;

  // ─── MOCK IMPLEMENTATIONS ─────────────────────────────────────────
  Future<ApiResponse<Map<String, dynamic>>> _mockLogin(
    String email, String password) async {
    await Future.delayed(const Duration(milliseconds: 1200));

    // Accept any email/password for demo
    if (email.isEmpty || password.isEmpty) {
      return ApiResponse.error(message: 'Email dan password tidak boleh kosong');
    }
    if (password.length < 6) {
      return ApiResponse.error(message: 'Password salah');
    }

    final user = DummyData.demoUser.copyWith(email: email);
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(AppConstants.keyToken, 'mock_token_${DateTime.now().millisecondsSinceEpoch}');
    await prefs.setString(AppConstants.keyUser, jsonEncode(user.toJson()));

    return ApiResponse.success(
      data: {'token': 'mock_token', 'user': user.toJson()},
      message: 'Login berhasil',
    );
  }

  Future<ApiResponse<UserModel>> _mockRegister(String name, String email) async {
    await Future.delayed(const Duration(milliseconds: 1000));
    final user = DummyData.demoUser.copyWith(name: name, email: email);
    return ApiResponse.success(data: user, message: 'Registrasi berhasil');
  }
}
