import '../../core/constants/allergy_constants.dart';
import '../../core/constants/api_constants.dart';

class UserModel {
  final String id;
  final String name;
  final String email;
  final String role; // 'student' | 'SCHOOL_PIC'
  final String? schoolId;
  final String? schoolName;
  final String? className;
  final String? gender; // 'L' or 'P'
  final int? age;
  final String? profileImageUrl;
  final String? schoolLevel; // SD, SMP, SMA, SMK
  final DateTime createdAt;

  // SPPG info (dari login response)
  final String? sppgId;
  final String? sppgName;
  final String? provinsi;
  final String? kabupatenKota;

  // Auth provider & kelengkapan profil
  final String authProvider; // 'local' | 'google'
  final bool profileComplete;

  // Alergi makanan (hanya untuk pemilik akun)
  // allergyFilled = false → belum diisi; true + allergies kosong → "Tidak ada alergi"
  final List<String> allergies;
  final String? allergyOther;
  final bool allergyFilled;

  const UserModel({
    required this.id,
    required this.name,
    required this.email,
    this.role = 'student',
    this.schoolId,
    this.schoolName,
    this.className,
    this.gender,
    this.age,
    this.profileImageUrl,
    this.schoolLevel,
    required this.createdAt,
    this.sppgId,
    this.sppgName,
    this.provinsi,
    this.kabupatenKota,
    this.authProvider = 'local',
    this.profileComplete = false,
    this.allergies = const [],
    this.allergyOther,
    this.allergyFilled = false,
  });

  bool get isSchoolPic => role == 'SCHOOL_PIC';

  factory UserModel.fromJson(Map<String, dynamic> json) {
    final role = (json['role'] as String?) ?? 'student';
    final schoolId = json['school_id']?.toString();
    final sppgId = json['sppg_id'] as String?;
    final gender = json['gender'] as String?;
    final age = json['age'] is int
        ? json['age'] as int
        : (json['age'] is num ? (json['age'] as num).toInt() : null);
    final allergyFilled = json['allergy_filled'] as bool? ?? false;
    final computedComplete = role == 'SCHOOL_PIC'
        ? (schoolId != null && schoolId.trim().isNotEmpty)
        : (gender != null && gender.trim().isNotEmpty) &&
            age != null &&
            (sppgId != null && sppgId.trim().isNotEmpty) &&
            (schoolId != null && schoolId.trim().isNotEmpty) &&
            allergyFilled;

    return UserModel(
      id: json['id']?.toString() ?? '',
      name: json['name'] as String? ?? '',
      email: json['email'] as String? ?? '',
      role: role,
      schoolId: schoolId,
      schoolName: json['school_name'] as String?,
      className: json['class'] as String?,
      gender: gender,
      age: age,
      profileImageUrl: (json['profile_image_url'] ?? json['profileImageUrl']) as String?,
      schoolLevel: json['school_level'] as String?,
      createdAt: json['created_at'] != null
          ? DateTime.parse(json['created_at'] as String)
          : DateTime.now(),
      sppgId: sppgId,
      sppgName: json['sppg_name'] as String?,
      provinsi: json['provinsi'] as String?,
      kabupatenKota: json['kabupaten_kota'] as String?,
      authProvider: (json['auth_provider'] as String?) ?? 'local',
      profileComplete: json['profile_complete'] as bool? ?? computedComplete,
      // Data lama (cache / akun lama) tidak punya field ini → anggap belum diisi
      allergies: (json['allergies'] as List<dynamic>?)
              ?.map((e) => e.toString())
              .toList() ??
          const [],
      allergyOther: json['allergy_other'] as String?,
      allergyFilled: allergyFilled,
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'id': id,
      'name': name,
      'email': email,
      'role': role,
      'school_id': schoolId,
      'school_name': schoolName,
      'class': className,
      'gender': gender,
      'age': age,
      'profile_image_url': profileImageUrl,
      'school_level': schoolLevel,
      'created_at': createdAt.toIso8601String(),
      'sppg_id': sppgId,
      'sppg_name': sppgName,
      'provinsi': provinsi,
      'kabupaten_kota': kabupatenKota,
      'auth_provider': authProvider,
      'profile_complete': profileComplete,
      'allergies': allergies,
      'allergy_other': allergyOther,
      'allergy_filled': allergyFilled,
    };
  }

  UserModel copyWith({
    String? id,
    String? name,
    String? email,
    String? role,
    String? schoolId,
    String? schoolName,
    String? className,
    String? gender,
    int? age,
    String? profileImageUrl,
    String? schoolLevel,
    DateTime? createdAt,
    String? sppgId,
    String? sppgName,
    String? provinsi,
    String? kabupatenKota,
    String? authProvider,
    bool? profileComplete,
    List<String>? allergies,
    String? allergyOther,
    bool? allergyFilled,
  }) {
    return UserModel(
      id: id ?? this.id,
      name: name ?? this.name,
      email: email ?? this.email,
      role: role ?? this.role,
      schoolId: schoolId ?? this.schoolId,
      schoolName: schoolName ?? this.schoolName,
      className: className ?? this.className,
      gender: gender ?? this.gender,
      age: age ?? this.age,
      profileImageUrl: profileImageUrl ?? this.profileImageUrl,
      schoolLevel: schoolLevel ?? this.schoolLevel,
      createdAt: createdAt ?? this.createdAt,
      sppgId: sppgId ?? this.sppgId,
      sppgName: sppgName ?? this.sppgName,
      provinsi: provinsi ?? this.provinsi,
      kabupatenKota: kabupatenKota ?? this.kabupatenKota,
      authProvider: authProvider ?? this.authProvider,
      profileComplete: profileComplete ?? this.profileComplete,
      // allergyOther ikut terbawa; untuk mengubahnya (termasuk menjadi null)
      // gunakan withAllergy().
      allergies: allergies ?? this.allergies,
      allergyOther: allergyOther ?? this.allergyOther,
      allergyFilled: allergyFilled ?? this.allergyFilled,
    );
  }

  /// Salinan dengan data alergi baru. `allergyOther` boleh null
  /// (misalnya saat "Lainnya" tidak lagi dipilih). Otomatis menandai sudah diisi.
  UserModel withAllergy({
    required List<String> allergies,
    String? allergyOther,
  }) {
    final nowComplete = (gender != null && gender!.trim().isNotEmpty) &&
        age != null &&
        (sppgId != null && sppgId!.trim().isNotEmpty) &&
        (schoolId != null && schoolId!.trim().isNotEmpty);
    return UserModel(
      id: id,
      name: name,
      email: email,
      schoolId: schoolId,
      schoolName: schoolName,
      className: className,
      gender: gender,
      age: age,
      profileImageUrl: profileImageUrl,
      schoolLevel: schoolLevel,
      createdAt: createdAt,
      sppgId: sppgId,
      sppgName: sppgName,
      provinsi: provinsi,
      kabupatenKota: kabupatenKota,
      authProvider: authProvider,
      profileComplete: profileComplete || nowComplete,
      allergies: List.unmodifiable(allergies),
      allergyOther: allergies.contains(AllergyConstants.otherValue)
          ? allergyOther
          : null,
      allergyFilled: true,
    );
  }

  /// Daftar label alergi untuk ditampilkan (mis. ["Kacang", "Lainnya: bawang"]).
  List<String> get allergyLabels {
    return allergies.map((a) {
      if (a == AllergyConstants.otherValue) {
        final other = allergyOther?.trim() ?? '';
        return other.isEmpty ? 'Lainnya' : 'Lainnya: $other';
      }
      return AllergyConstants.labelOf(a);
    }).toList();
  }

  /// Ringkasan satu baris: "Belum diisi" / "Tidak ada alergi" / "Kacang, Susu".
  String get allergySummary {
    if (!allergyFilled) return 'Belum diisi';
    if (allergies.isEmpty) return 'Tidak ada alergi';
    return allergyLabels.join(', ');
  }

  String get genderLabel {
    switch (gender) {
      case 'L': return 'Laki-laki';
      case 'P': return 'Perempuan';
      default: return '-';
    }
  }

  String get initials {
    final parts = name.trim().split(' ');
    if (parts.length >= 2) {
      return '${parts[0][0]}${parts[1][0]}'.toUpperCase();
    }
    return name.isNotEmpty ? name[0].toUpperCase() : '?';
  }

  /// Mengembalikan URL lengkap foto profil jika ada.
  String? get fullProfileImageUrl {
    if (profileImageUrl == null || profileImageUrl!.trim().isEmpty) return null;
    final url = profileImageUrl!.trim();
    if (url.startsWith('http://') || url.startsWith('https://')) {
      return url;
    }
    final base = ApiConstants.baseUrl.endsWith('/')
        ? ApiConstants.baseUrl.substring(0, ApiConstants.baseUrl.length - 1)
        : ApiConstants.baseUrl;
    final path = url.startsWith('/') ? url : '/$url';
    return '$base$path';
  }
}