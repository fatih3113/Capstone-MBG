// File ini mendefinisikan model menu harian MBG per sekolah serta item komponen makanannya.

import 'food_model.dart';
import 'nutrition_model.dart';

/// Model hasil penilaian Machine Learning terhadap kandungan gizi menu MBG
class MlAssessmentModel {
  final String statusEnergi;
  final String statusProtein;
  final String statusLemak;
  final String statusKarbohidrat;
  final String statusSerat;
  final String statusKalsium;
  final String statusBesi;
  final bool modelAvailable;
  final String? catatan;

  const MlAssessmentModel({
    required this.statusEnergi,
    required this.statusProtein,
    required this.statusLemak,
    required this.statusKarbohidrat,
    required this.statusSerat,
    required this.statusKalsium,
    required this.statusBesi,
    required this.modelAvailable,
    this.catatan,
  });

  factory MlAssessmentModel.fromJson(Map<String, dynamic> json) {
    return MlAssessmentModel(
      statusEnergi: json['status_energi'] as String? ?? 'belum_dapat_dinilai',
      statusProtein: json['status_protein'] as String? ?? 'belum_dapat_dinilai',
      statusLemak: json['status_lemak'] as String? ?? 'belum_dapat_dinilai',
      statusKarbohidrat: json['status_karbohidrat'] as String? ?? 'belum_dapat_dinilai',
      statusSerat: json['status_serat'] as String? ?? 'belum_dapat_dinilai',
      statusKalsium: json['status_kalsium'] as String? ?? 'belum_dapat_dinilai',
      statusBesi: json['status_besi'] as String? ?? 'belum_dapat_dinilai',
      modelAvailable: json['model_available'] as bool? ?? false,
      catatan: json['catatan'] as String?,
    );
  }

  Map<String, dynamic> toJson() => {
    'status_energi': statusEnergi,
    'status_protein': statusProtein,
    'status_lemak': statusLemak,
    'status_karbohidrat': statusKarbohidrat,
    'status_serat': statusSerat,
    'status_kalsium': statusKalsium,
    'status_besi': statusBesi,
    'model_available': modelAvailable,
    'catatan': catatan,
  };
}

// MbgMenuModel: data menu harian MBG untuk sekolah tertentu pada tanggal dan hari tertentu.
class MbgMenuModel {
  final String id;
  final String schoolId;
  final String schoolName;
  final String sppgName;
  final String? sasaran;
  final String? imageUrl;
  final DateTime date;
  final String dayName;
  final List<MbgMenuItemModel> items;
  final NutritionModel? totalNutrition;
  final MlAssessmentModel? mlAssessment;

  const MbgMenuModel({
    required this.id,
    required this.schoolId,
    required this.schoolName,
    this.sppgName = 'SPPG Penyedia',
    this.sasaran,
    this.imageUrl,
    required this.date,
    required this.dayName,
    required this.items,
    this.totalNutrition,
    this.mlAssessment,
  });

  // Factory untuk memetakan data JSON jadwal menu harian dari backend.
  factory MbgMenuModel.fromJson(Map<String, dynamic> json) {
    final school = json['school'] as Map<String, dynamic>?;
    final sppg = school?['sppg'] as Map<String, dynamic>?;

    return MbgMenuModel(
      id: json['id']?.toString() ?? '',
      schoolId: (json['school_id'] ?? json['schoolId'] ?? school?['id'])?.toString() ?? '',
      schoolName: (json['school_name'] ?? school?['name']) as String? ?? '',
      sppgName: (json['sppg_name'] ?? json['sppgName'] ?? sppg?['name']) as String? ?? 'SPPG Penyedia',
      sasaran: json['sasaran'] as String?,
      imageUrl: (json['image_url'] ?? json['imageUrl']) as String?,
      date: json['date'] != null
          ? DateTime.parse(json['date'] as String)
          : DateTime.now(),
      dayName: (json['day_name'] ?? json['dayName']) as String? ?? '',
      items: (json['items'] as List<dynamic>?)
              ?.map((e) => MbgMenuItemModel.fromJson(e as Map<String, dynamic>))
              .toList() ??
          [],
      totalNutrition: json['totalNutrition'] != null
          ? NutritionModel.fromJson(json['totalNutrition'] as Map<String, dynamic>)
          : null,
      mlAssessment: json['mlAssessment'] != null
          ? MlAssessmentModel.fromJson(json['mlAssessment'] as Map<String, dynamic>)
          : null,
    );
  }

  // Mengubah objek menu ke dalam format JSON.
  Map<String, dynamic> toJson() => {
    'id': id,
    'school_id': schoolId,
    'school_name': schoolName,
    'sppg_name': sppgName,
    'sasaran': sasaran,
    'image_url': imageUrl,
    'date': date.toIso8601String(),
    'day_name': dayName,
    'items': items.map((e) => e.toJson()).toList(),
    'totalNutrition': totalNutrition?.toJson(),
    'mlAssessment': mlAssessment?.toJson(),
  };

  // Mengambil daftar nama seluruh hidangan dalam menu ini.
  List<String> get foodNames => items.map((e) => e.food.name).toList();

  /// Hitung total nutrisi kumulatif dari semua hidangan
  NutritionModel get calculatedTotalNutrition {
    if (totalNutrition != null) return totalNutrition!;
    return items.fold(NutritionModel.zero(), (acc, item) {
      final n = item.food.nutrition;
      if (n == null) return acc;
      return acc + n.scaleByPortion(item.portionGram);
    });
  }
}

// MbgMenuItemModel: rincian satu item hidangan dalam menu beserta berat porsi standar (gram).
class MbgMenuItemModel {
  final String id;
  final String menuId;
  final FoodModel food;
  final double portionGram;

  const MbgMenuItemModel({
    required this.id,
    required this.menuId,
    required this.food,
    required this.portionGram,
  });

  // Factory untuk mengonversi data JSON item makanan ke MbgMenuItemModel.
  factory MbgMenuItemModel.fromJson(Map<String, dynamic> json) {
    return MbgMenuItemModel(
      id: json['id']?.toString() ?? '',
      menuId: json['menu_id']?.toString() ?? '',
      food: FoodModel.fromJson(json['food'] as Map<String, dynamic>? ?? {}),
      portionGram: (json['portion_gram'] as num?)?.toDouble() ?? 100,
    );
  }

  Map<String, dynamic> toJson() => {
    'id': id,
    'menu_id': menuId,
    'food': food.toJson(),
    'portion_gram': portionGram,
  };
}
