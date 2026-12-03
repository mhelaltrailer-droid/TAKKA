import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:takka_mobile/core/location/location_outcome.dart';
import 'package:takka_mobile/core/location/obour_geofence.dart';
import 'package:takka_mobile/features/auth/data/app_role.dart';
import 'package:takka_mobile/features/auth/data/courier_interest_service.dart';
import 'package:takka_mobile/features/auth/data/guest_auth_intent.dart';
import 'package:takka_mobile/features/auth/data/role_pick.dart';
import 'package:takka_mobile/features/auth/presentation/courier_interest_sheet.dart';
import 'package:takka_mobile/features/auth/presentation/custom_auth_screen.dart';
import 'package:takka_mobile/features/auth/presentation/guest_sign_up_prompt.dart';
import 'package:takka_mobile/features/auth/presentation/guest_welcome_card.dart';
import 'package:takka_mobile/features/auth/presentation/role_picker_screen.dart';

CourierInterestService _service(
  http.Response Function(http.Request request) handler,
) {
  return CourierInterestService(
    client: MockClient((request) async => handler(request)),
  );
}

/// Arabic bodies need an explicit utf-8 charset (the default is latin1).
http.Response _json(Object body, int status) => http.Response(
  jsonEncode(body),
  status,
  headers: const {'content-type': 'application/json; charset=utf-8'},
);

Widget _app(Widget child) => MaterialApp(
  home: Directionality(textDirection: TextDirection.rtl, child: child),
);

void main() {
  group('location outcome', () {
    const districts = ['الحي الأول', 'الحي الثاني'];

    test('inside a known district', () {
      expect(
        outcomeFromDetection(
          const ObourDetectResult.district('الحي الأول'),
          knownDistricts: districts,
        ),
        LocationOutcome.inDistrict,
      );
    });

    test('a polygon the admin list does not have is unclear', () {
      expect(
        outcomeFromDetection(
          const ObourDetectResult.district('حي محذوف'),
          knownDistricts: districts,
        ),
        LocationOutcome.inCityUnclear,
      );
      expect(
        outcomeFromDetection(
          const ObourDetectResult.cityOnly(),
          knownDistricts: districts,
        ),
        LocationOutcome.inCityUnclear,
      );
    });

    test('outside Obour', () {
      expect(
        outcomeFromDetection(
          const ObourDetectResult.outsideCity(),
          knownDistricts: districts,
        ),
        LocationOutcome.outsideCity,
      );
    });

    test('«لسه مش بنوصل لمنطقتك» only outside and with no district picked', () {
      expect(notServedMessage, 'لسه مش بنوصل لمنطقتك');
      expect(shouldShowNotServed(LocationOutcome.outsideCity, ''), isTrue);
      expect(
        shouldShowNotServed(LocationOutcome.outsideCity, 'الحي الأول'),
        isFalse,
      );
      expect(shouldShowNotServed(LocationOutcome.unavailable, ''), isFalse);
      expect(shouldShowNotServed(null, ''), isFalse);
    });

    test('the picker auto-opens once while no district is selected', () {
      expect(
        shouldAutoOpenDistrictPicker(
          selectedDistrict: '',
          alreadyPrompted: false,
        ),
        isTrue,
      );
      expect(
        shouldAutoOpenDistrictPicker(
          selectedDistrict: '',
          alreadyPrompted: true,
        ),
        isFalse,
      );
      expect(
        shouldAutoOpenDistrictPicker(
          selectedDistrict: 'الحي الأول',
          alreadyPrompted: false,
        ),
        isFalse,
      );
      expect(pickDistrictLabel, 'اختار الحي');
    });
  });

  group('role picks', () {
    test('a courier signs up as a customer account', () {
      expect(RolePick.customer.appRole, AppRole.customer);
      expect(RolePick.courier.appRole, AppRole.customer);
      expect(RolePick.kitchen.appRole, AppRole.kitchenOwner);
      expect(RolePick.courier.title, 'مندوب سِكّة');
    });
  });

  group('courier public policy', () {
    test('reads the signup switch and enabled vehicles', () {
      final policy = CourierPublicPolicy.fromJson({
        'courierSignupEnabled': true,
        'enabledVehicleTypes': ['car', 'motorcycle', 'boat'],
      });
      expect(policy.signupEnabled, isTrue);
      expect(policy.vehicleTypes, ['car', 'motorcycle']);
    });

    test(
      'a missing switch means closed, a missing list means the defaults',
      () {
        final policy = CourierPublicPolicy.fromJson({});
        expect(policy.signupEnabled, isFalse);
        expect(policy.vehicleTypes, ['motorcycle', 'bicycle']);
      },
    );

    test('loadPolicy falls back to closed when the server fails', () async {
      final failing = _service((_) => http.Response('nope', 500));
      expect((await failing.loadPolicy()).signupEnabled, isFalse);
      final throwing = CourierInterestService(
        client: MockClient((_) async => throw Exception('offline')),
      );
      final policy = await throwing.loadPolicy();
      expect(policy.signupEnabled, isFalse);
      expect(policy.vehicleTypes, ['motorcycle', 'bicycle']);
    });
  });

  group('courier interest service', () {
    test('posts name, phone and vehicle without any auth header', () async {
      late http.Request seen;
      final service = _service((request) {
        seen = request;
        return http.Response('{"success":true}', 200);
      });
      await service.submit(
        name: 'محمود',
        phone: '01012345678',
        vehicleType: 'bicycle',
      );
      expect(seen.url.path, '/api/mobile/courier-interest');
      expect(seen.headers.containsKey('Authorization'), isFalse);
      expect(jsonDecode(seen.body), {
        'name': 'محمود',
        'phone': '01012345678',
        'vehicleType': 'bicycle',
      });
    });

    test('shows the server message on a rejected submit', () async {
      final service = _service(
        (_) =>
            _json({'error': 'رقم الموبايل لازم يكون 11 رقم ويبدأ بـ 01.'}, 400),
      );
      expect(
        () => service.submit(name: 'م', phone: '1', vehicleType: 'bicycle'),
        throwsA(
          isA<CourierInterestException>().having(
            (e) => e.message,
            'message',
            contains('11 رقم'),
          ),
        ),
      );
    });

    test('a network failure becomes a friendly message', () async {
      final service = CourierInterestService(
        client: MockClient((_) async => throw Exception('offline')),
      );
      expect(
        () => service.submit(
          name: 'محمود',
          phone: '01012345678',
          vehicleType: 'bicycle',
        ),
        throwsA(isA<CourierInterestException>()),
      );
    });
  });

  group('guest welcome card', () {
    testWidgets('shows the text and two buttons side by side', (tester) async {
      var signIn = 0;
      var signUp = 0;
      await tester.pumpWidget(
        _app(
          Scaffold(
            body: GuestWelcomeCard(
              onSignIn: () => signIn++,
              onSignUp: () => signUp++,
            ),
          ),
        ),
      );

      expect(find.text('أهلًا بيك في تكّة!'), findsOneWidget);
      expect(
        find.textContaining('عشان تطلب أكل بيتي أو تنضم كمطبخ'),
        findsOneWidget,
      );
      final signInButton = find.byKey(const ValueKey('guest-welcome-sign-in'));
      final signUpButton = find.byKey(const ValueKey('guest-welcome-sign-up'));
      expect(find.text('تسجيل دخول'), findsOneWidget);
      expect(find.text('إنشاء حساب'), findsOneWidget);
      // Same row: same vertical position.
      expect(
        tester.getCenter(signInButton).dy,
        tester.getCenter(signUpButton).dy,
      );

      await tester.tap(signInButton);
      await tester.tap(signUpButton);
      expect(signIn, 1);
      expect(signUp, 1);
    });
  });

  group('guest sign-up prompt', () {
    testWidgets('offers the same two buttons', (tester) async {
      await tester.pumpWidget(
        _app(
          Builder(
            builder: (context) => Scaffold(
              body: TextButton(
                onPressed: () => showGuestSignUpPrompt(context),
                child: const Text('open'),
              ),
            ),
          ),
        ),
      );
      await tester.tap(find.text('open'));
      await tester.pumpAndSettle();

      expect(
        find.byKey(const ValueKey('guest-prompt-sign-in')),
        findsOneWidget,
      );
      expect(
        find.byKey(const ValueKey('guest-prompt-sign-up')),
        findsOneWidget,
      );
      expect(find.text('تسجيل دخول'), findsOneWidget);
      expect(find.text('إنشاء حساب'), findsOneWidget);
      expect(find.text('إغلاق'), findsOneWidget);
    });
  });

  group('role picker', () {
    testWidgets('shows three big cards, the title and the footnote', (
      tester,
    ) async {
      await tester.pumpWidget(
        _app(
          RolePickerScreen(
            mode: AuthMode.signIn,
            service: _service((_) => http.Response('{}', 200)),
          ),
        ),
      );

      expect(find.text('هتستخدم تكّة إزاي؟'), findsOneWidget);
      expect(find.text('عميل'), findsOneWidget);
      expect(find.text('مطبخ'), findsOneWidget);
      expect(find.text('مندوب سِكّة'), findsOneWidget);
      expect(find.text('تقدر تغيّر اختيارك في أي وقت'), findsOneWidget);
    });

    testWidgets('the title follows the button the guest tapped', (
      tester,
    ) async {
      await tester.pumpWidget(
        _app(
          RolePickerScreen(
            mode: AuthMode.signUp,
            service: _service((_) => http.Response('{}', 200)),
          ),
        ),
      );
      expect(find.text('إنشاء حساب'), findsOneWidget);
    });

    Future<GuestAuthIntent?> pumpAndPick(
      WidgetTester tester,
      String cardKey,
      CourierInterestService service,
    ) async {
      GuestAuthIntent? result;
      await tester.pumpWidget(
        _app(
          Builder(
            builder: (context) => Scaffold(
              body: TextButton(
                onPressed: () async {
                  result = await Navigator.of(context).push<GuestAuthIntent>(
                    MaterialPageRoute(
                      builder: (_) => RolePickerScreen(
                        mode: AuthMode.signIn,
                        service: service,
                      ),
                    ),
                  );
                },
                child: const Text('go'),
              ),
            ),
          ),
        ),
      );
      await tester.tap(find.text('go'));
      await tester.pumpAndSettle();
      await tester.tap(find.byKey(ValueKey(cardKey)));
      await tester.pumpAndSettle();
      return result;
    }

    testWidgets('customer and kitchen pop their role', (tester) async {
      final customer = await pumpAndPick(
        tester,
        'role-card-customer',
        _service((_) => http.Response('{}', 200)),
      );
      expect(customer?.role, AppRole.customer);
      expect(customer?.openCourierAfterAuth, isFalse);

      final kitchen = await pumpAndPick(
        tester,
        'role-card-kitchen',
        _service((_) => http.Response('{}', 200)),
      );
      expect(kitchen?.role, AppRole.kitchenOwner);
    });

    testWidgets('courier with signup open goes on to sign-in/up', (
      tester,
    ) async {
      final intent = await pumpAndPick(
        tester,
        'role-card-courier',
        _service(
          (_) => http.Response(
            jsonEncode({
              'courierSignupEnabled': true,
              'enabledVehicleTypes': ['motorcycle'],
            }),
            200,
          ),
        ),
      );
      expect(intent?.role, AppRole.customer);
      expect(intent?.openCourierAfterAuth, isTrue);
    });

    testWidgets(
      'courier with signup closed opens the sheet, saves, and stays on the picker',
      (tester) async {
        final posted = <Map<String, dynamic>>[];
        final service = _service((request) {
          if (request.method == 'GET') {
            return http.Response(
              jsonEncode({
                'courierSignupEnabled': false,
                'enabledVehicleTypes': ['motorcycle', 'bicycle'],
              }),
              200,
            );
          }
          posted.add(jsonDecode(request.body) as Map<String, dynamic>);
          return http.Response('{"success":true}', 200);
        });

        await tester.pumpWidget(
          _app(RolePickerScreen(mode: AuthMode.signIn, service: service)),
        );
        await tester.tap(find.byKey(const ValueKey('role-card-courier')));
        await tester.pumpAndSettle();

        expect(find.text('سِكّة جاية قريب 🛵'), findsOneWidget);
        expect(
          find.textContaining(
            'سيب اسمك ورقمك وهنبلّغك أول ما نفتح تسجيل المناديب',
          ),
          findsOneWidget,
        );
        // Only the admin-enabled vehicle types.
        expect(find.text('موتوسيكل'), findsOneWidget);
        expect(find.text('عجلة'), findsOneWidget);
        expect(find.text('عربية'), findsNothing);
        expect(find.text('مشي'), findsNothing);

        // Invalid input is blocked before any request.
        await tester.tap(find.text('سجّلني'));
        await tester.pumpAndSettle();
        expect(posted, isEmpty);
        expect(find.text('اكتب اسمك'), findsOneWidget);

        await tester.enterText(find.byType(TextFormField).at(0), 'محمود علي');
        await tester.enterText(find.byType(TextFormField).at(1), '0123');
        await tester.tap(find.text('سجّلني'));
        await tester.pumpAndSettle();
        expect(posted, isEmpty);
        expect(find.textContaining('11 رقمًا'), findsOneWidget);

        await tester.enterText(
          find.byType(TextFormField).at(1),
          '+20 101 234 5678',
        );
        await tester.tap(find.text('عجلة'));
        await tester.tap(find.text('سجّلني'));
        await tester.pumpAndSettle();

        expect(posted, [
          {
            'name': 'محمود علي',
            'phone': '01012345678',
            'vehicleType': 'bicycle',
          },
        ]);
        // Sheet closed, success message shown, still picking a role.
        expect(find.text('سِكّة جاية قريب 🛵'), findsNothing);
        expect(find.text(courierInterestSuccess), findsOneWidget);
        expect(find.text('هتستخدم تكّة إزاي؟'), findsOneWidget);
      },
    );

    testWidgets(
      'the sheet keeps open and shows the error when the save fails',
      (tester) async {
        final service = _service((request) {
          if (request.method == 'GET') {
            return http.Response('{"courierSignupEnabled":false}', 200);
          }
          return _json({'error': 'طلبات كتير'}, 429);
        });
        await tester.pumpWidget(
          _app(RolePickerScreen(mode: AuthMode.signUp, service: service)),
        );
        await tester.tap(find.byKey(const ValueKey('role-card-courier')));
        await tester.pumpAndSettle();
        await tester.enterText(find.byType(TextFormField).at(0), 'محمود علي');
        await tester.enterText(find.byType(TextFormField).at(1), '01012345678');
        await tester.tap(find.text('سجّلني'));
        await tester.pumpAndSettle();

        expect(find.text('طلبات كتير'), findsOneWidget);
        expect(find.text('سِكّة جاية قريب 🛵'), findsOneWidget);
      },
    );
  });

  testWidgets('the interest sheet offers only the given vehicle ids', (
    tester,
  ) async {
    await tester.pumpWidget(
      _app(
        Scaffold(
          body: CourierInterestSheet(
            vehicleTypes: const ['car'],
            service: _service((_) => http.Response('{}', 200)),
          ),
        ),
      ),
    );
    expect(find.text('عربية'), findsOneWidget);
    expect(find.text('موتوسيكل'), findsNothing);
  });

  test('the guest bridge hands the pick to the root and can be cleared', () {
    GuestAuthBridge.reset();
    expect(GuestAuthBridge.intent.value, isNull);
    GuestAuthBridge.intent.value = const GuestAuthIntent(
      role: AppRole.kitchenOwner,
    );
    expect(GuestAuthBridge.intent.value?.role, AppRole.kitchenOwner);
    GuestAuthBridge.reset();
    expect(GuestAuthBridge.intent.value, isNull);
  });
}
