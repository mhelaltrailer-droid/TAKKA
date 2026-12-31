import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:takka_mobile/features/cart/presentation/order_submit_button.dart';

Widget _app(OrderSubmitState state, VoidCallback onPressed) => MaterialApp(
  home: Directionality(
    textDirection: TextDirection.rtl,
    child: Scaffold(
      body: Padding(
        padding: const EdgeInsets.all(20),
        child: OrderSubmitButton(state: state, onPressed: onPressed),
      ),
    ),
  ),
);

void main() {
  group('OrderSubmitButton', () {
    testWidgets('idle shows the current label and steps, and taps submit', (
      tester,
    ) async {
      var taps = 0;
      await tester.pumpWidget(_app(OrderSubmitState.idle, () => taps++));

      expect(find.text('إرسال الطلب'), findsOneWidget);
      expect(find.text('بيتبعت'), findsOneWidget);
      expect(find.text('وصل المطبخ'), findsOneWidget);

      await tester.tap(find.text('إرسال الطلب'));
      expect(taps, 1);
    });

    testWidgets('sending shows the sending label and ignores extra taps', (
      tester,
    ) async {
      var taps = 0;
      await tester.pumpWidget(_app(OrderSubmitState.sending, () => taps++));
      // Let the label cross-fade finish; the steam/wave keep looping, so
      // pumpAndSettle would never settle here.
      await tester.pump(const Duration(milliseconds: 800));

      expect(find.text('بنبعت طلبك للمطبخ…'), findsOneWidget);
      expect(find.text('إرسال الطلب'), findsNothing);

      await tester.tap(find.text('بنبعت طلبك للمطبخ…'));
      await tester.pump(const Duration(milliseconds: 300));
      expect(taps, 0);
    });

    testWidgets('success shows the arrived label and ignores taps', (
      tester,
    ) async {
      var taps = 0;
      await tester.pumpWidget(_app(OrderSubmitState.success, () => taps++));
      await tester.pump(const Duration(milliseconds: 1200));

      expect(find.text('طلبك وصل للمطبخ'), findsOneWidget);

      await tester.tap(find.text('طلبك وصل للمطبخ'));
      await tester.pump(const Duration(milliseconds: 300));
      expect(taps, 0);
    });

    testWidgets('returning to idle after an error allows retrying', (
      tester,
    ) async {
      var taps = 0;
      await tester.pumpWidget(_app(OrderSubmitState.sending, () => taps++));
      await tester.pump(const Duration(milliseconds: 800));
      expect(find.text('بنبعت طلبك للمطبخ…'), findsOneWidget);

      await tester.pumpWidget(_app(OrderSubmitState.idle, () => taps++));
      await tester.pump(const Duration(milliseconds: 800));
      expect(find.text('إرسال الطلب'), findsOneWidget);

      await tester.tap(find.text('إرسال الطلب'));
      expect(taps, 1);
    });

    testWidgets('state is exposed to accessibility, not color only', (
      tester,
    ) async {
      final handle = tester.ensureSemantics();
      await tester.pumpWidget(_app(OrderSubmitState.sending, () {}));

      expect(find.bySemanticsLabel('بنبعت طلبك للمطبخ…'), findsOneWidget);
      handle.dispose();
    });
  });
}
