import 'dart:typed_data';
import 'package:dio/dio.dart';
import '../../core/constants/api_constants.dart';
import '../../core/network/api_response.dart';
import '../../core/network/dio_client.dart';

class OmprengScanResult {
  final int count;
  final double avgConfidence;
  final String? annotatedImageBase64;

  const OmprengScanResult({
    required this.count,
    required this.avgConfidence,
    this.annotatedImageBase64,
  });

  factory OmprengScanResult.fromJson(Map<String, dynamic> json) {
    return OmprengScanResult(
      count: (json['count'] as num?)?.toInt() ?? 0,
      avgConfidence: (json['avg_confidence'] as num?)?.toDouble() ?? 0.0,
      annotatedImageBase64: json['annotated_image_base64'] as String?,
    );
  }
}

class OmprengLogItem {
  final String id;
  final String date;
  final int receivedCount;
  final String? receivedAt;
  final String foodCondition;
  final String? receivedNotes;
  final int? returnedCount;
  final int damagedCount;
  final int missingCount;
  final String? returnedAt;
  final String? returnedNotes;
  final String status;

  const OmprengLogItem({
    required this.id,
    required this.date,
    required this.receivedCount,
    this.receivedAt,
    required this.foodCondition,
    this.receivedNotes,
    this.returnedCount,
    required this.damagedCount,
    required this.missingCount,
    this.returnedAt,
    this.returnedNotes,
    required this.status,
  });

  factory OmprengLogItem.fromJson(Map<String, dynamic> json) {
    return OmprengLogItem(
      id: json['id']?.toString() ?? '',
      date: json['date']?.toString() ?? '',
      receivedCount: (json['received_count'] as num?)?.toInt() ?? 0,
      receivedAt: json['received_at'] as String?,
      foodCondition: json['food_condition'] as String? ?? 'BAIK',
      receivedNotes: json['received_notes'] as String?,
      returnedCount: (json['returned_count'] as num?)?.toInt(),
      damagedCount: (json['damaged_count'] as num?)?.toInt() ?? 0,
      missingCount: (json['missing_count'] as num?)?.toInt() ?? 0,
      returnedAt: json['returned_at'] as String?,
      returnedNotes: json['returned_notes'] as String?,
      status: json['status'] as String? ?? 'RECEIVED',
    );
  }
}

class PicSummary {
  final int totalReceived;
  final int totalReturned;
  final int totalDamaged;
  final int totalMissing;

  const PicSummary({
    required this.totalReceived,
    required this.totalReturned,
    required this.totalDamaged,
    required this.totalMissing,
  });

  factory PicSummary.fromJson(Map<String, dynamic> json) {
    return PicSummary(
      totalReceived: (json['total_received'] as num?)?.toInt() ?? 0,
      totalReturned: (json['total_returned'] as num?)?.toInt() ?? 0,
      totalDamaged: (json['total_damaged'] as num?)?.toInt() ?? 0,
      totalMissing: (json['total_missing'] as num?)?.toInt() ?? 0,
    );
  }
}

class PicService {
  String _extractError(DioException e, String fallback) {
    final data = e.response?.data;
    if (data is Map<String, dynamic>) {
      final msg = data['message'];
      if (msg is String && msg.trim().isNotEmpty) return msg;
    }
    return fallback;
  }

  Future<ApiResponse<Map<String, dynamic>>> getDashboard() async {
    try {
      final res = await DioClient.instance.get(ApiConstants.picDashboard);
      return ApiResponse.fromJson(
        res.data as Map<String, dynamic>,
        (data) => Map<String, dynamic>.from(data as Map),
      );
    } on DioException catch (e) {
      return ApiResponse.error(
        message: _extractError(e, 'Gagal memuat dashboard PIC Sekolah.'),
      );
    }
  }

  Future<ApiResponse<Map<String, dynamic>>> getOmprengLogs({
    String? startDate,
    String? endDate,
  }) async {
    try {
      final res = await DioClient.instance.get(
        ApiConstants.picOmpreng,
        queryParameters: {
          if (startDate != null) 'start_date': startDate,
          if (endDate != null) 'end_date': endDate,
          'limit': 50,
        },
      );
      return ApiResponse.fromJson(
        res.data as Map<String, dynamic>,
        (data) => Map<String, dynamic>.from(data as Map),
      );
    } on DioException catch (e) {
      return ApiResponse.error(
        message: _extractError(e, 'Gagal memuat riwayat ompreng.'),
      );
    }
  }

  Future<ApiResponse<OmprengScanResult>> scanOmprengImage(
    Uint8List imageBytes, {
    String filename = 'ompreng.jpg',
  }) async {
    try {
      final formData = FormData.fromMap({
        'image': MultipartFile.fromBytes(
          imageBytes,
          filename: filename.isNotEmpty ? filename : 'ompreng.jpg',
        ),
      });
      final res = await DioClient.instance.post(
        ApiConstants.picOmprengScan,
        data: formData,
        options: Options(
          sendTimeout: const Duration(seconds: 45),
          receiveTimeout: const Duration(seconds: 45),
        ),
      );
      return ApiResponse.fromJson(
        res.data as Map<String, dynamic>,
        (data) => OmprengScanResult.fromJson(data as Map<String, dynamic>),
      );
    } on DioException catch (e) {
      return ApiResponse.error(
        message: _extractError(e, 'Gagal memindai foto ompreng.'),
      );
    } catch (e) {
      return ApiResponse.error(
        message: 'Gagal membaca file foto ompreng: $e',
      );
    }
  }

  Future<ApiResponse<OmprengLogItem>> receiveOmpreng({
    required int receivedCount,
    required String foodCondition,
    String? notes,
    String? date,
  }) async {
    try {
      final res = await DioClient.instance.post(
        ApiConstants.picOmprengReceive,
        data: {
          'received_count': receivedCount,
          'food_condition': foodCondition,
          if (notes != null && notes.trim().isNotEmpty)
            'received_notes': notes.trim(),
          if (date != null) 'date': date,
        },
      );
      return ApiResponse.fromJson(
        res.data as Map<String, dynamic>,
        (data) => OmprengLogItem.fromJson(data as Map<String, dynamic>),
      );
    } on DioException catch (e) {
      return ApiResponse.error(
        message: _extractError(e, 'Gagal mencatat ompreng datang.'),
      );
    }
  }

  Future<ApiResponse<OmprengLogItem>> returnOmpreng({
    required int returnedCount,
    int damagedCount = 0,
    String? notes,
    String? date,
  }) async {
    try {
      final res = await DioClient.instance.post(
        ApiConstants.picOmprengReturn,
        data: {
          'returned_count': returnedCount,
          'damaged_count': damagedCount,
          if (notes != null && notes.trim().isNotEmpty)
            'returned_notes': notes.trim(),
          if (date != null) 'date': date,
        },
      );
      return ApiResponse.fromJson(
        res.data as Map<String, dynamic>,
        (data) => OmprengLogItem.fromJson(data as Map<String, dynamic>),
      );
    } on DioException catch (e) {
      return ApiResponse.error(
        message: _extractError(e, 'Gagal mencatat pengembalian ompreng.'),
      );
    }
  }

  Future<ApiResponse<List<Map<String, dynamic>>>> getSchoolAllergies() async {
    try {
      final res = await DioClient.instance.get(ApiConstants.picAllergies);
      return ApiResponse.fromJson(
        res.data as Map<String, dynamic>,
        (data) {
          final map = data as Map<String, dynamic>;
          final list = map['students'] as List<dynamic>? ?? const [];
          return list
              .map((e) => Map<String, dynamic>.from(e as Map))
              .toList();
        },
      );
    } on DioException catch (e) {
      return ApiResponse.error(
        message: _extractError(e, 'Gagal memuat daftar alergi siswa.'),
      );
    }
  }

  Future<ApiResponse<List<Map<String, dynamic>>>> getIncidents() async {
    try {
      final res = await DioClient.instance.get(ApiConstants.picIncidents);
      return ApiResponse.fromJson(
        res.data as Map<String, dynamic>,
        (data) {
          final list = data as List<dynamic>? ?? const [];
          return list
              .map((e) => Map<String, dynamic>.from(e as Map))
              .toList();
        },
      );
    } on DioException catch (e) {
      return ApiResponse.error(
        message: _extractError(e, 'Gagal memuat riwayat laporan insiden.'),
      );
    }
  }

  Future<ApiResponse<Map<String, dynamic>>> reportIncident({
    required String severity,
    required int affectedCount,
    required String description,
  }) async {
    try {
      final res = await DioClient.instance.post(
        ApiConstants.picIncidents,
        data: {
          'severity': severity,
          'affected_count': affectedCount,
          'description': description.trim(),
        },
      );
      return ApiResponse.fromJson(
        res.data as Map<String, dynamic>,
        (data) => Map<String, dynamic>.from(data as Map),
      );
    } on DioException catch (e) {
      return ApiResponse.error(
        message: _extractError(e, 'Gagal mengirim laporan insiden.'),
      );
    }
  }
}
