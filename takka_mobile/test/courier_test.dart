import 'package:flutter_test/flutter_test.dart';
import 'package:takka_mobile/features/courier/data/courier_models.dart';
import 'package:takka_mobile/features/courier/data/courier_share.dart';
import 'package:takka_mobile/features/kitchen_management/data/kitchen_id_gate.dart';

void main() {
  group('referral code input', () {
    test('adds the SK- prefix and upper-cases', () {
      expect(normalizeReferralCodeInput('ab23cd'), 'SK-AB23CD');
      expect(normalizeReferralCodeInput(' sk-ab23cd '), 'SK-AB23CD');
      expect(normalizeReferralCodeInput('SKAB23CD'), 'SK-AB23CD');
    });

    test('rejects codes the server would never generate', () {
      expect(normalizeReferralCodeInput(''), isNull);
      expect(normalizeReferralCodeInput('SK-ABC'), isNull);
      // I, O, 0 and 1 are not in the server alphabet.
      expect(normalizeReferralCodeInput('SK-AB01IO'), isNull);
    });
  });

  group('national id input', () {
    test('accepts 14 digits including Arabic-Indic digits', () {
      expect(normalizeNationalIdInput('29901011234567'), '29901011234567');
      expect(normalizeNationalIdInput('٢٩٩٠١٠١١٢٣٤٥٦٧'), '29901011234567');
      expect(normalizeNationalIdInput('299 0101 1234567'), '29901011234567');
    });

    test('rejects wrong length, century digit and impossible dates', () {
      expect(normalizeNationalIdInput('1234'), isNull);
      expect(normalizeNationalIdInput('19901011234567'), isNull);
      expect(normalizeNationalIdInput('29913011234567'), isNull);
    });
  });

  group('enabled vehicle types', () {
    test('keeps the known ids the server sends', () {
      expect(courierVehicleTypesFromApi(['car', 'bicycle', 'boat']), [
        'car',
        'bicycle',
      ]);
    });

    test('falls back to motorcycle + bicycle when missing or empty', () {
      expect(courierVehicleTypesFromApi(null), ['motorcycle', 'bicycle']);
      expect(courierVehicleTypesFromApi(<String>[]), ['motorcycle', 'bicycle']);
      expect(courierVehicleTypesFromApi(['boat']), ['motorcycle', 'bicycle']);
    });
  });

  test('share text carries the code and no link when none is given', () {
    final text = buildCourierShareText(code: 'SK-AB23CD');
    expect(text, contains('SK-AB23CD'));
    expect(text, contains('سِكّة'));
    expect(text.contains('http'), isFalse);
    expect(
      buildCourierShareText(code: 'SK-AB23CD', appLink: 'https://x.test/app'),
      contains('https://x.test/app'),
    );
  });

  group('CourierMe', () {
    test('not registered keeps the entry hidden until signup is enabled', () {
      final closed = CourierMe.fromJson({
        'registered': false,
        'signupEnabled': false,
        'codeRequired': true,
      });
      expect(closed.showEntry, isFalse);
      final open = CourierMe.fromJson({
        'registered': false,
        'signupEnabled': true,
      });
      expect(open.showEntry, isTrue);
    });

    test('registered courier always sees the entry and the missing photos', () {
      final me = CourierMe.fromJson({
        'registered': true,
        'signupEnabled': false,
        'status': 'ACCEPTED',
        'vehicleType': 'motorcycle',
        'documents': {
          'items': [
            {'type': 'NATIONAL_ID_FRONT', 'status': 'APPROVED'},
            {
              'type': 'SELFIE',
              'status': 'REJECTED',
              'reviewNotes': 'الصورة مش واضحة',
            },
          ],
        },
        'readiness': {
          'canReceiveOrders': false,
          'blockedReason': 'ارفع البطاقة',
        },
        'referralCode': {
          'code': 'SK-AB23CD',
          'status': 'ACTIVE',
          'used': 3,
          'max': 10,
        },
      });
      expect(me.showEntry, isTrue);
      expect(me.status, CourierStatusKind.accepted);
      expect(me.vehicleNeedsLicense, isTrue);
      expect(me.canReceiveOrders, isFalse);
      expect(me.missingRequired, [
        CourierDocType.nationalIdBack,
        CourierDocType.selfie,
      ]);
      expect(me.referralCode?.remaining, 7);
    });

    test('selfie is camera only, ID photos are not', () {
      expect(CourierDocType.selfie.cameraOnly, isTrue);
      expect(CourierDocType.nationalIdFront.cameraOnly, isFalse);
    });
  });

  group('KitchenIdGate', () {
    test('banner only for warn / blocked kitchens without an ID', () {
      KitchenIdGate gate(String state, {bool hasId = false}) =>
          KitchenIdGate.fromJson({
            'state': state,
            'completedOrders': 22,
            'warnAfterOrders': 20,
            'blockAfterOrders': 25,
            'hasId': hasId,
            'message': 'نص',
          });
      expect(gate('ok').showBanner, isFalse);
      expect(gate('off').showBanner, isFalse);
      expect(gate('warn').showBanner, isTrue);
      expect(gate('blocked').showBanner, isTrue);
      expect(gate('blocked', hasId: true).showBanner, isFalse);
    });
  });
}
