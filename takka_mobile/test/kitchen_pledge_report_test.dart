import 'package:flutter_test/flutter_test.dart';
import 'package:takka_mobile/features/kitchen_management/data/food_safety_pledge.dart';
import 'package:takka_mobile/features/orders/presentation/kitchen_report_sheet.dart';

void main() {
  test('pledge parses and only shows while there is something to accept', () {
    final pledge = FoodSafetyPledge.fromJson({
      'required': true,
      'version': 2,
      'text': 'نص التعهد',
      'acceptedAt': null,
      'needsAcceptance': true,
      'blocksOrders': true,
    })!;
    expect(pledge.version, 2);
    expect(pledge.blocksOrders, isTrue);
    expect(pledge.showCard, isTrue);

    final done = FoodSafetyPledge.fromJson({
      'required': true,
      'version': 2,
      'text': 'نص التعهد',
      'acceptedAt': '2026-12-02T10:00:00.000Z',
      'needsAcceptance': false,
      'blocksOrders': false,
    })!;
    expect(done.showCard, isFalse);
    expect(done.acceptedAt, isNotNull);
    expect(FoodSafetyPledge.fromJson(null), isNull);
  });

  test('kitchen report options match the server types', () {
    expect(
      kitchenReportOptions.map((o) => o.$1),
      ['KITCHEN_SAFETY', 'KITCHEN_SUSPECT_ORDER', 'KITCHEN_DELAY', 'KITCHEN_OTHER'],
    );
  });

  test('kitchen report WhatsApp message carries order number and note', () {
    final message = buildKitchenReportMessage(
      orderNumber: ' TK-12 ',
      problemLabel: 'طلب مشكوك فيه',
      note: ' العميل مبيردش ',
    );
    expect(message, contains('رقم الطلب: TK-12'));
    expect(message, contains('المشكلة: طلب مشكوك فيه'));
    expect(message, contains('تفاصيل: العميل مبيردش'));
    expect(
      buildKitchenReportMessage(orderNumber: '1', problemLabel: 'x'),
      isNot(contains('تفاصيل')),
    );
  });
}
