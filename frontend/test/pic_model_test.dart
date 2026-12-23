import 'package:flutter_test/flutter_test.dart';
import 'package:mbg_nutrition/data/models/user_model.dart';
import 'package:mbg_nutrition/data/services/pic_service.dart';

void main() {
  group('PIC Sekolah Models & Role Unit Tests', () {
    test('UserModel mengenali role SCHOOL_PIC dan kelengkapan profilnya', () {
      final pic = UserModel.fromJson({
        'id': 'pic-1',
        'name': 'Bapak Prawiwo',
        'email': 'pic.sma2brebes@gmail.com',
        'role': 'SCHOOL_PIC',
        'school_id': 'school-1',
        'school_name': 'SMA N 2 Brebes',
        'sppg_id': 'sppg-1',
      });

      expect(pic.isSchoolPic, isTrue);
      expect(pic.profileComplete, isTrue);
      expect(pic.toJson()['role'], equals('SCHOOL_PIC'));
    });

    test('OmprengLogItem memetakan data datang, kembali, dan selisih dengan benar', () {
      final log = OmprengLogItem.fromJson({
        'id': 'log-1',
        'date': '2026-12-23',
        'received_count': 120,
        'food_condition': 'BAIK',
        'returned_count': 115,
        'damaged_count': 2,
        'missing_count': 3,
        'status': 'DISCREPANCY',
      });

      expect(log.date, equals('2026-12-23'));
      expect(log.receivedCount, equals(120));
      expect(log.returnedCount, equals(115));
      expect(log.damagedCount, equals(2));
      expect(log.missingCount, equals(3));
      expect(log.status, equals('DISCREPANCY'));
    });

    test('OmprengScanResult dan PicSummary memetakan JSON dengan aman', () {
      final scan = OmprengScanResult.fromJson({
        'count': 10,
        'avg_confidence': 0.92,
        'annotated_image_base64': 'abc123',
      });
      expect(scan.count, equals(10));
      expect(scan.avgConfidence, closeTo(0.92, 0.001));
      expect(scan.annotatedImageBase64, equals('abc123'));

      final sum = PicSummary.fromJson({
        'total_received': 300,
        'total_returned': 295,
        'total_damaged': 2,
        'total_missing': 3,
      });
      expect(sum.totalReceived, equals(300));
      expect(sum.totalReturned, equals(295));
      expect(sum.totalDamaged, equals(2));
      expect(sum.totalMissing, equals(3));
    });
  });
}
