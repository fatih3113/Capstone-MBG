import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:provider/provider.dart';
import 'package:mbg_nutrition/data/services/auth_service.dart';
import 'package:mbg_nutrition/features/auth/login_page.dart';
import 'package:mbg_nutrition/providers/auth_provider.dart';

void main() {
  group('LoginPage Widget Tests', () {
    Widget buildLoginPage() {
      return MaterialApp(
        home: ChangeNotifierProvider(
          create: (_) => AuthProvider(AuthService()),
          child: const LoginPage(),
        ),
      );
    }

    testWidgets('menampilkan field email, password, tombol masuk, dan Google',
        (tester) async {
      await tester.pumpWidget(buildLoginPage());

      expect(find.text('Email'), findsOneWidget);
      expect(find.text('Password'), findsOneWidget);
      expect(find.text('Masuk'), findsOneWidget);
      expect(find.text('Lanjutkan dengan Google'), findsOneWidget);
      expect(find.text('Daftar Sekarang'), findsOneWidget);
    });

    testWidgets('menampilkan pesan validasi saat submit form kosong',
        (tester) async {
      await tester.pumpWidget(buildLoginPage());

      final loginBtn = find.text('Masuk');
      await tester.ensureVisible(loginBtn);
      await tester.tap(loginBtn);
      await tester.pump();

      expect(find.text('Email tidak boleh kosong'), findsOneWidget);
      expect(find.text('Password tidak boleh kosong'), findsOneWidget);
    });
  });
}
