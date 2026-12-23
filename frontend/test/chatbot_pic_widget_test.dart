import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:mbg_nutrition/features/chat/chatbot_page.dart';
import 'package:mbg_nutrition/shared/widgets/robot_mascot.dart';

void main() {
  group('Chatbot & RobotMascot Widget Tests', () {
    testWidgets('RobotMascotAvatar merender maskot tanpa background lingkaran',
        (tester) async {
      await tester.pumpWidget(
        const MaterialApp(
          home: Scaffold(
            body: Center(
              child: RobotMascotAvatar(size: 72, withBackground: false),
            ),
          ),
        ),
      );

      expect(find.byType(RobotMascotAvatar), findsOneWidget);
      expect(find.byType(CustomPaint), findsWidgets);
    });

    testWidgets('ChatbotPage menampilkan header Asisten Gizi MBG dan topik cepat',
        (tester) async {
      await tester.pumpWidget(
        const MaterialApp(
          home: ChatbotPage(),
        ),
      );

      expect(find.text('Asisten Gizi MBG'), findsOneWidget);
      expect(find.text('Siap membantu seputar MBG & Gizi'), findsOneWidget);
      expect(find.text('AI RAG'), findsNothing);
      expect(find.text('Tujuan program MBG?'), findsOneWidget);
      expect(find.text('Tanya seputar MBG atau gizi...'), findsOneWidget);
    });
  });
}
