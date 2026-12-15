import 'package:dio/dio.dart';
import '../../core/constants/api_constants.dart';
import '../../core/network/api_response.dart';
import '../../core/network/dio_client.dart';

class ChatMessage {
  final String role; // 'user' | 'assistant'
  final String content;
  final List<String> sources;
  final DateTime timestamp;

  ChatMessage({
    required this.role,
    required this.content,
    this.sources = const [],
    DateTime? timestamp,
  }) : timestamp = timestamp ?? DateTime.now();

  Map<String, dynamic> toHistoryJson() => {
        'role': role,
        'content': content,
      };
}

class ChatReply {
  final String answer;
  final List<String> sources;

  const ChatReply({
    required this.answer,
    this.sources = const [],
  });

  factory ChatReply.fromJson(Map<String, dynamic> json) {
    final rawSources = json['sources'] as List<dynamic>? ?? const [];
    return ChatReply(
      answer: json['answer'] as String? ?? '',
      sources: rawSources.map((e) => e.toString()).toList(),
    );
  }
}

class ChatService {
  Future<ApiResponse<ChatReply>> sendMessage({
    required String message,
    required List<ChatMessage> history,
  }) async {
    try {
      final response = await DioClient.instance.post(
        ApiConstants.chat,
        data: {
          'message': message.trim(),
          'history': history.map((m) => m.toHistoryJson()).toList(),
        },
      );
      return ApiResponse.fromJson(
        response.data,
        (data) => ChatReply.fromJson(data as Map<String, dynamic>),
      );
    } on DioException catch (e) {
      if (e.type == DioExceptionType.connectionTimeout ||
          e.type == DioExceptionType.receiveTimeout ||
          e.type == DioExceptionType.connectionError) {
        return ApiResponse.error(
          message: 'Gagal terhubung ke server. Periksa koneksi internet Anda.',
        );
      }
      final data = e.response?.data;
      final msg = data is Map ? data['message']?.toString() : null;
      return ApiResponse.error(
        message: msg ?? 'Gagal mendapatkan jawaban dari Asisten Gizi.',
      );
    } catch (_) {
      return ApiResponse.error(
        message: 'Terjadi kesalahan. Silakan coba lagi.',
      );
    }
  }
}
