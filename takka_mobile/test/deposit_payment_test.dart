import 'package:flutter_test/flutter_test.dart';
import 'package:takka_mobile/features/cart/data/order_service.dart';
import 'package:takka_mobile/features/orders/presentation/deposit_payment_card.dart';

void main() {
  test('parses the kitchen InstaPay details', () {
    final info = DepositPaymentInfo.fromJson({
      'accountName': ' مطبخ ماما ',
      'instapayHandle': 'mama@instapay',
      'instapayLink': 'https://ipn.eg/S/mama/instapay/AB12',
    });
    expect(info, isNotNull);
    expect(info!.accountName, 'مطبخ ماما');
    expect(info.instapayHandle, 'mama@instapay');
    expect(info.instapayLink, 'https://ipn.eg/S/mama/instapay/AB12');
  });

  test('null or empty payment data gives no card details', () {
    expect(DepositPaymentInfo.fromJson(null), isNull);
    expect(DepositPaymentInfo.fromJson('x'), isNull);
    expect(
      DepositPaymentInfo.fromJson({'instapayHandle': ' ', 'instapayLink': null}),
      isNull,
    );
  });

  test('formats the exact deposit amount', () {
    expect(formatDepositAmount(150), '150');
    expect(formatDepositAmount(150.5), '150.5');
    expect(formatDepositAmount(99.25), '99.25');
  });
}
