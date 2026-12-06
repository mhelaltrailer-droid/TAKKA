import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:takka_mobile/core/location/obour_geofence.dart';
import 'package:takka_mobile/core/location/obour_location_picker.dart';
import 'package:takka_mobile/core/location/pin_map_screen.dart';
import 'package:takka_mobile/core/location/pin_zone.dart';

// Nasr City, where the tester stood when the bug was reported.
const _nasrLat = 30.05212;
const _nasrLng = 31.35665;

void main() {
  group('Obour bounds for the pin', () {
    test('Nasr City is outside, the Obour centre is inside', () {
      expect(isInsideObour(_nasrLat, _nasrLng), isFalse);
      final center = pinStartCenter(null);
      expect(isInsideObour(center.lat, center.lng), isTrue);
    });

    test('blocked hint only for a pin outside Obour', () {
      expect(
        pinBlockedHint(PinSubject.delivery, _nasrLat, _nasrLng),
        'لازم يكون العنوان جوه مدينة العبور',
      );
      expect(
        pinBlockedHint(PinSubject.kitchen, _nasrLat, _nasrLng),
        'لازم يكون المطبخ جوه مدينة العبور',
      );
      final center = pinStartCenter(null);
      expect(
        pinBlockedHint(PinSubject.delivery, center.lat, center.lng),
        isNull,
      );
      expect(pinBlockedHint(PinSubject.delivery, null, null), isNull);
    });

    test('every district opens the map on a point inside Obour', () {
      for (final polygon in obourDistrictPolygons) {
        final c = pinStartCenter(polygon.name);
        expect(isInsideObour(c.lat, c.lng), isTrue, reason: polygon.name);
      }
      final fallback = pinStartCenter('حي مش موجود');
      expect(isInsideObour(fallback.lat, fallback.lng), isTrue);
    });

    test('messages differ for customer and kitchen', () {
      expect(
        pinGpsOutsideMessage(PinSubject.delivery),
        'إنت دلوقتي بره العبور. حرّك الدبوس على مكان التوصيل بالظبط',
      );
      expect(
        pinGpsOutsideMessage(PinSubject.kitchen),
        'إنت دلوقتي بره العبور. حرّك الدبوس على مكان مطبخك بالظبط',
      );
      expect(
        pinConfirmMessage(PinSubject.delivery),
        'اتأكد إن الدبوس على مكان التوصيل بالظبط، ولو مش مظبوط حرّكه',
      );
      expect(
        pinConfirmMessage(PinSubject.kitchen),
        'اتأكد إن الدبوس على مكان مطبخك بالظبط، ولو مش مظبوط حرّكه',
      );
    });
  });

  group('ObourPinMapScreen', () {
    Future<void> pump(
      WidgetTester tester, {
      required PinSubject subject,
      required double lat,
      required double lng,
      bool gpsWasOutside = false,
    }) async {
      await tester.pumpWidget(
        MaterialApp(
          home: Directionality(
            textDirection: TextDirection.rtl,
            child: ObourPinMapScreen(
              subject: subject,
              initialLatitude: lat,
              initialLongitude: lng,
              gpsWasOutside: gpsWasOutside,
            ),
          ),
        ),
      );
      await tester.pump();
    }

    String message(WidgetTester tester) =>
        tester.widget<Text>(find.byKey(const Key('pin_message'))).data!;

    FilledButton confirm(WidgetTester tester) =>
        tester.widget<FilledButton>(find.byKey(const Key('pin_confirm')));

    testWidgets('confirm is disabled while the pin is outside Obour', (
      tester,
    ) async {
      await pump(
        tester,
        subject: PinSubject.delivery,
        lat: _nasrLat,
        lng: _nasrLng,
      );
      expect(confirm(tester).onPressed, isNull);
      expect(message(tester), 'لازم يكون العنوان جوه مدينة العبور');
    });

    testWidgets('kitchen wording when outside', (tester) async {
      await pump(
        tester,
        subject: PinSubject.kitchen,
        lat: _nasrLat,
        lng: _nasrLng,
      );
      expect(confirm(tester).onPressed, isNull);
      expect(message(tester), 'لازم يكون المطبخ جوه مدينة العبور');
    });

    testWidgets('GPS outside: one message, pin on district, confirm enabled', (
      tester,
    ) async {
      final c = pinStartCenter('الحي السابع');
      await pump(
        tester,
        subject: PinSubject.delivery,
        lat: c.lat,
        lng: c.lng,
        gpsWasOutside: true,
      );
      expect(
        message(tester),
        'إنت دلوقتي بره العبور. حرّك الدبوس على مكان التوصيل بالظبط',
      );
      expect(confirm(tester).onPressed, isNotNull);
    });

    testWidgets('inside Obour: check-the-pin message and confirm enabled', (
      tester,
    ) async {
      final c = pinStartCenter(null);
      await pump(tester, subject: PinSubject.kitchen, lat: c.lat, lng: c.lng);
      expect(
        message(tester),
        'اتأكد إن الدبوس على مكان مطبخك بالظبط، ولو مش مظبوط حرّكه',
      );
      expect(confirm(tester).onPressed, isNotNull);
    });

    testWidgets('dragging the pin moves it', (tester) async {
      final c = pinStartCenter(null);
      await pump(tester, subject: PinSubject.delivery, lat: c.lat, lng: c.lng);
      final before = tester
          .widgetList<Text>(find.byType(Text))
          .map((t) => t.data)
          .firstWhere((d) => d != null && d.contains(','))!;
      final gesture = await tester.startGesture(
        tester.getCenter(find.byKey(const Key('pin_marker'))),
      );
      await gesture.moveBy(const Offset(40, 0));
      await tester.pump();
      await gesture.moveBy(const Offset(40, 0));
      await tester.pump();
      await gesture.up();
      await tester.pump();
      final after = tester
          .widgetList<Text>(find.byType(Text))
          .map((t) => t.data)
          .firstWhere((d) => d != null && d.contains(','))!;
      expect(after, isNot(before));
    });

    testWidgets('confirm pops the pin coordinates', (tester) async {
      final c = pinStartCenter(null);
      DeliveryCoords? result;
      await tester.pumpWidget(
        MaterialApp(
          home: Builder(
            builder: (context) => TextButton(
              onPressed: () async {
                result = await Navigator.of(context).push<DeliveryCoords>(
                  MaterialPageRoute(
                    builder: (_) => ObourPinMapScreen(
                      subject: PinSubject.delivery,
                      initialLatitude: c.lat,
                      initialLongitude: c.lng,
                    ),
                  ),
                );
              },
              child: const Text('open'),
            ),
          ),
        ),
      );
      await tester.tap(find.text('open'));
      await tester.pumpAndSettle(const Duration(milliseconds: 100));
      await tester.tap(find.byKey(const Key('pin_confirm')));
      await tester.pumpAndSettle(const Duration(milliseconds: 100));
      expect(result?.latitude, c.lat);
      expect(result?.longitude, c.lng);
    });
  });

  group('ObourLocationPicker', () {
    testWidgets('«اختار على الخريطة» works without GPS and ends with ✓', (
      tester,
    ) async {
      ObourLocationSelection? selection;
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: SingleChildScrollView(
              child: ObourLocationPicker(
                onChanged: (value) => selection = value,
              ),
            ),
          ),
        ),
      );
      await tester.pump(const Duration(milliseconds: 100));

      expect(find.text('تحديد موقعي الحالي'), findsOneWidget);
      expect(find.text('اختار على الخريطة'), findsOneWidget);
      expect(find.byKey(const Key('pin_confirmed')), findsNothing);

      await tester.tap(find.byKey(const Key('pin_choose_on_map')));
      await tester.pumpAndSettle(const Duration(milliseconds: 100));
      await tester.tap(find.byKey(const Key('pin_confirm')));
      await tester.pumpAndSettle(const Duration(milliseconds: 100));

      expect(find.text('✓ اتحدد الموقع'), findsOneWidget);
      expect(find.text('تعديل'), findsOneWidget);
      expect(selection?.latitude, isNotNull);
      expect(
        isInsideObour(selection!.latitude!, selection!.longitude!),
        isTrue,
      );
    });

    testWidgets('a saved pin outside Obour is not shown as confirmed', (
      tester,
    ) async {
      await tester.pumpWidget(
        MaterialApp(
          home: Scaffold(
            body: SingleChildScrollView(
              child: ObourLocationPicker(
                initialLatitude: _nasrLat,
                initialLongitude: _nasrLng,
                subject: PinSubject.kitchen,
                coordsRequired: true,
                onChanged: (_) {},
              ),
            ),
          ),
        ),
      );
      await tester.pump(const Duration(milliseconds: 100));
      expect(find.byKey(const Key('pin_confirmed')), findsNothing);
      expect(find.text('اختار على الخريطة'), findsOneWidget);
    });
  });
}
