import 'package:dio/dio.dart';
import '../../core/constants/api_constants.dart';
import '../../core/network/api_response.dart';
import '../../core/network/dio_client.dart';

class ExecutedAgentAction {
  final String type;
  final String status; // 'success' | 'blocked'
  final String message;

  const ExecutedAgentAction({
    required this.type,
    required this.status,
    required this.message,
  });

  factory ExecutedAgentAction.fromJson(Map<String, dynamic> json) {
    return ExecutedAgentAction(
      type: json['type']?.toString() ?? '',
      status: json['status']?.toString() ?? '',
      message: json['message']?.toString() ?? '',
    );
  }
}

class ChatMessage {
  final String role; // 'user' | 'assistant'
  final String content;
  final List<String> sources;
  final List<String> toolsUsed;
  final List<ExecutedAgentAction> executedActions;
  final DateTime timestamp;

  ChatMessage({
    required this.role,
    required this.content,
    this.sources = const [],
    this.toolsUsed = const [],
    this.executedActions = const [],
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
  final List<String> toolsUsed;
  final List<ExecutedAgentAction> executedActions;

  const ChatReply({
    required this.answer,
    this.sources = const [],
    this.toolsUsed = const [],
    this.executedActions = const [],
  });

  factory ChatReply.fromJson(Map<String, dynamic> json) {
    final rawSources = json['sources'] as List<dynamic>? ?? const [];
    final rawTools = json['tools_used'] as List<dynamic>? ?? const [];
    final rawActions = json['executed_actions'] as List<dynamic>? ?? const [];
    return ChatReply(
      answer: json['answer'] as String? ?? '',
      sources: rawSources.map((e) => e.toString()).toList(),
      toolsUsed: rawTools.map((e) => e.toString()).toList(),
      executedActions: rawActions
          .whereType<Map<String, dynamic>>()
          .map(ExecutedAgentAction.fromJson)
          .toList(),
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
        options: Options(
          receiveTimeout: const Duration(seconds: 60),
        ),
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
