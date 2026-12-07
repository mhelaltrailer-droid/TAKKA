import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:takka_mobile/features/cart/data/order_service.dart';
import 'package:takka_mobile/features/cart/presentation/checkout_payment_breakdown.dart';

Widget _app(Widget child) => MaterialApp(
  home: Directionality(
    textDirection: TextDirection.rtl,
    child: Scaffold(body: child),
  ),
);

void main() {
  group('CheckoutQuote totals', () {
    test('parses subtotal and deposit from the quote response', () {
      final quote = CheckoutQuote.fromJson({
        'orderable': true,
        'blockingError': null,
        'subtotal': 200,
        'deposit': 80,
        'lines': const [],
        'changes': const [],
      });

      expect(quote.subtotal, 200);
      expect(quote.deposit, 80);
      expect(quote.remainingAmount, 120);
    });

    test('remaining is null when the quote omits totals', () {
      final quote = CheckoutQuote.fromJson({
        'orderable': true,
        'lines': const [],
        'changes': const [],
      });

      expect(quote.subtotal, isNull);
      expect(quote.deposit, isNull);
      expect(quote.remainingAmount, isNull);
    });
  });

  group('CheckoutPaymentBreakdown', () {
    test(
      'remainingFrom uses subtotal minus deposit and does not go negative',
      () {
        expect(
          CheckoutPaymentBreakdown.remainingFrom(subtotal: 200, deposit: 80),
          120,
        );
        expect(
          CheckoutPaymentBreakdown.remainingFrom(subtotal: 50, deposit: 80),
          0,
        );
      },
    );

    testWidgets('pickup shows deposit and remaining, not a delivery row', (
      tester,
    ) async {
      await tester.pumpWidget(
        _app(
          const CheckoutPaymentBreakdown(
            depositAmount: 80,
            remainingAmount: 120,
            isDelivery: false,
          ),
        ),
      );

      expect(find.text('قبل إرسال الطلب'), findsOneWidget);
      expect(find.text('عربون دلوقتي'), findsOneWidget);
      expect(find.text('80 جنيه'), findsOneWidget);
      expect(find.text('الباقي'), findsOneWidget);
      expect(find.text('120 جنيه'), findsOneWidget);
      expect(
        find.text('تدفعه للمطبخ وإنت بتستلم، كاش أو تحويل'),
        findsOneWidget,
      );
      expect(find.text('التوصيل'), findsNothing);
      expect(find.text('بيتحدد بعد ما المطبخ يقبل الطلب'), findsNothing);
      expect(find.text('بيتحوّل للمطبخ لما الأوردر يجهز'), findsNothing);
      expect(
        find.text('العربون الآن · التوصيل بعد القبول · الباقي عند الاستلام'),
        findsNothing,
      );
    });

    testWidgets('delivery adds the pending fee row and transfer note', (
      tester,
    ) async {
      await tester.pumpWidget(
        _app(
          const CheckoutPaymentBreakdown(
            depositAmount: 40,
            remainingAmount: 60,
            isDelivery: true,
          ),
        ),
      );

      expect(find.text('عربون دلوقتي'), findsOneWidget);
      expect(find.text('40 جنيه'), findsOneWidget);
      expect(find.text('التوصيل'), findsOneWidget);
      expect(find.text('بيتحدد بعد ما المطبخ يقبل الطلب'), findsOneWidget);
      expect(find.text('الباقي'), findsOneWidget);
      expect(find.text('60 جنيه'), findsOneWidget);
      expect(find.text('بيتحوّل للمطبخ لما الأوردر يجهز'), findsOneWidget);
      expect(find.text('تدفعه للمطبخ وإنت بتستلم، كاش أو تحويل'), findsNothing);
    });
  });
}
