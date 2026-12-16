import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:takka_mobile/core/splash/opening_splash_gate.dart';

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  testWidgets('opening splash shows skip hint then reveals the child', (
    tester,
  ) async {
    await tester.pumpWidget(
      const MaterialApp(
        home: OpeningSplashGate(
          bypassAnimation: false,
          playDuration: Duration(milliseconds: 800),
          fadeDuration: Duration(milliseconds: 100),
          child: Scaffold(body: Center(child: Text('home-ready'))),
        ),
      ),
    );

    expect(find.text('تخطي'), findsOneWidget);
    expect(find.text('home-ready'), findsOneWidget);

    // Whole overlay is tappable; the hint itself is IgnorePointer.
    await tester.tapAt(const Offset(200, 300));
    await tester.pump();
    await tester.pump(const Duration(milliseconds: 150));

    expect(find.text('تخطي'), findsNothing);
    expect(find.text('home-ready'), findsOneWidget);
  });

  testWidgets('opening splash auto-exits after the play duration', (
    tester,
  ) async {
    await tester.pumpWidget(
      const MaterialApp(
        home: OpeningSplashGate(
          bypassAnimation: false,
          playDuration: Duration(milliseconds: 200),
          fadeDuration: Duration(milliseconds: 50),
          child: Scaffold(body: Center(child: Text('after-splash'))),
        ),
      ),
    );

    expect(find.text('تخطي'), findsOneWidget);

    await tester.pump(const Duration(milliseconds: 220));
    await tester.pump(const Duration(milliseconds: 80));

    expect(find.text('تخطي'), findsNothing);
    expect(find.text('after-splash'), findsOneWidget);
  });

  testWidgets('bypassAnimation skips the overlay immediately', (tester) async {
    await tester.pumpWidget(
      const MaterialApp(
        home: OpeningSplashGate(
          bypassAnimation: true,
          child: Scaffold(body: Center(child: Text('instant'))),
        ),
      ),
    );

    expect(find.text('تخطي'), findsNothing);
    expect(find.text('instant'), findsOneWidget);
  });
}
