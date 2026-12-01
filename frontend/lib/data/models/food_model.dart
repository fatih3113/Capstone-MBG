// File ini mendefinisikan model entitas makanan (FoodModel) seperti nama, kategori, gambar, dan deskripsi.

import 'nutrition_model.dart';

// FoodModel: representasi data bahan atau hidangan makanan yang terdaftar dalam database sistem MBG.
class FoodModel {
  final String id;
  final String name;
  final String category;
  final String? imageUrl;
  final String? description;
  final bool isActive;
  final NutritionModel? nutrition;

  const FoodModel({
    required this.id,
    required this.name,
    required this.category,
    this.imageUrl,
    this.description,
    this.isActive = true,
    this.nutrition,
  });

  // Factory untuk memetakan respons JSON dari server ke dalam objek FoodModel.
  factory FoodModel.fromJson(Map<String, dynamic> json) {
    return FoodModel(
      id: json['id']?.toString() ?? '',
      name: json['name'] as String? ?? '',
      category: json['category'] as String? ?? '',
      imageUrl: json['image_url'] as String?,
      description: json['description'] as String?,
      isActive: json['is_active'] as bool? ?? true,
      nutrition: json['nutrition'] != null
          ? NutritionModel.fromJson(json['nutrition'] as Map<String, dynamic>)
          : null,
    );
  }

  // Mengubah FoodModel menjadi representasi Map JSON.
  Map<String, dynamic> toJson() => {
    'id': id,
    'name': name,
    'category': category,
    'image_url': imageUrl,
    'description': description,
    'is_active': isActive,
    'nutrition': nutrition?.toJson(),
  };

  // Membuat salinan objek dengan modifikasi nilai tertentu (immutable update).
  FoodModel copyWith({
    String? id,
    String? name,
    String? category,
    String? imageUrl,
    String? description,
    bool? isActive,
    NutritionModel? nutrition,
  }) {
    return FoodModel(
      id: id ?? this.id,
      name: name ?? this.name,
      category: category ?? this.category,
      imageUrl: imageUrl ?? this.imageUrl,
      description: description ?? this.description,
      isActive: isActive ?? this.isActive,
      nutrition: nutrition ?? this.nutrition,
    );
  }

  @override
  bool operator ==(Object other) =>
      identical(this, other) || other is FoodModel && id == other.id;

  @override
  int get hashCode => id.hashCode;
}
