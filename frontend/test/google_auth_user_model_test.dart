import 'package:flutter_test/flutter_test.dart';
import 'package:mbg_nutrition/data/models/user_model.dart';

void main() {
  group('UserModel Google Auth & profileComplete', () {
    test('reads explicit profile_complete=false and auth_provider=google', () {
      final user = UserModel.fromJson({
        'id': 'u-1',
        'name': 'Budi Google',
        'email': 'budi@gmail.com',
        'auth_provider': 'google',
        'profile_complete': false,
        'allergy_filled': false,
      });

      expect(user.authProvider, 'google');
      expect(user.profileComplete, isFalse);
    });

    test('computes profileComplete=true when all required fields present', () {
      final user = UserModel.fromJson({
        'id': 'u-2',
        'name': 'Siti Siswa',
        'email': 'siti@gmail.com',
        'gender': 'P',
        'age': 13,
        'sppg_id': 'sppg-1',
        'school_id': 'school-1',
        'allergy_filled': true,
      });

      expect(user.authProvider, 'local');
      expect(user.profileComplete, isTrue);
    });

    test('computes profileComplete=false when allergy_filled is false', () {
      final user = UserModel.fromJson({
        'id': 'u-3',
        'name': 'Andi',
        'email': 'andi@gmail.com',
        'gender': 'L',
        'age': 14,
        'sppg_id': 'sppg-1',
        'school_id': 'school-1',
        'allergy_filled': false,
      });

      expect(user.profileComplete, isFalse);
    });
  });
}
