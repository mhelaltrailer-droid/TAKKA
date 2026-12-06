import 'package:clerk_auth/clerk_auth.dart' as clerk;
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:takka_mobile/core/ui/friendly_error.dart';
import 'package:takka_mobile/features/auth/presentation/custom_auth_screen.dart';

clerk.ClerkError _serverError(String message) {
  return clerk.ClerkError(
    code: clerk.ClerkErrorCode.serverErrorResponse,
    message: '{arg} (ERROR RECEIVED FROM SERVER)',
    argument: message,
  );
}

void main() {
  tearDown(resetForgotPasswordClerkSnackbarGate);

  group('forgot-password copy', () {
    test('unknown account is treated as a generic success', () {
      final error = _serverError("Couldn't find your account.");
      expect(isIdentifierNotFoundError(error), isTrue);
      expect(shouldContinueForgotPasswordAfterError(error), isTrue);
      expect(shouldContinueForgotPasswordAfterError(null), isTrue);
      expect(kForgotPasswordGenericInfo,
          'لو الإيميل ده متسجّل عندنا، هيوصلك رمز تأكيد عليه خلال دقايق');
      expect(kForgotPasswordGenericInfo.toLowerCase(), isNot(contains('spam')));
    });

    test('wrong or expired code, and unknown account, share one reset message',
        () {
      expect(
        forgotPasswordResetErrorMessage(
          _serverError('Incorrect code'),
        ),
        kForgotPasswordInvalidCode,
      );
      expect(
        forgotPasswordResetErrorMessage(
          _serverError('The code has expired'),
        ),
        kForgotPasswordInvalidCode,
      );
      expect(
        forgotPasswordResetErrorMessage(
          _serverError("Couldn't find your account."),
        ),
        kForgotPasswordInvalidCode,
      );
      expect(kForgotPasswordInvalidCode, 'الرمز غلط أو انتهت صلاحيته');
    });

    test('network-style failures stay failures and do not enumerate accounts',
        () {
      const network = 'SocketException: Failed host lookup';
      expect(shouldContinueForgotPasswordAfterError(network), isFalse);
      expect(friendlyErrorMessage(network), kFriendlyErrorMessage);
    });
  });

  group('clerkUserFacingMessage', () {
    test('translates "Couldn\'t find your account." and never returns English',
        () {
      final error = _serverError("Couldn't find your account.");
      final message = clerkUserFacingMessage(error);
      expect(message, contains('بيانات الدخول'));
      expect(message, isNot(contains("Couldn't find")));
      expect(RegExp(r"Couldn't find your account", caseSensitive: false)
          .hasMatch(message), isFalse);
    });

    test('keeps sign-up email-already-used copy', () {
      final error = _serverError(
        'That email address has already been taken.',
      );
      expect(
        clerkUserFacingMessage(error),
        'هذا البريد الإلكتروني مستخدم بالفعل. سجّل الدخول أو استخدم بريدًا آخر.',
      );
    });

    test('maps a wrong password to Arabic', () {
      expect(
        clerkUserFacingMessage(
          _serverError('Password is incorrect'),
        ),
        'كلمة المرور غير صحيحة.',
      );
    });
  });

  group('forgot-password snackbar gate', () {
    test('suppresses identifier-not-found only while the gate is armed', () {
      final error = _serverError("Couldn't find your account.");
      expect(shouldSuppressForgotPasswordClerkSnackbar(error), isFalse);
      suppressForgotPasswordClerkSnackbars();
      expect(shouldSuppressForgotPasswordClerkSnackbar(error), isTrue);
      expect(
        shouldSuppressForgotPasswordClerkSnackbar(
          _serverError('SocketException: Failed host lookup'),
        ),
        isFalse,
      );
    });
  });

  group('forgot-password reset step', () {
    testWidgets('shows the generic info, empty code hint, and both actions',
        (tester) async {
      await tester.pumpWidget(
        const MaterialApp(
          home: CustomAuthScreen(
            initialMode: AuthMode.forgotPassword,
            debugStartOnForgotReset: true,
            debugInitialEmail: 'guest@example.com',
          ),
        ),
      );
      await tester.pump();

      expect(find.text(kForgotPasswordGenericInfo), findsOneWidget);
      expect(find.text('أدخل رمز التأكيد وكلمة المرور الجديدة.'), findsOneWidget);
      expect(find.text('123456'), findsNothing);
      expect(find.text(kVerificationCodeHint), findsOneWidget);
      expect(find.text('ابعت الرمز تاني'), findsOneWidget);
      expect(find.text('اعمل حساب جديد'), findsOneWidget);
    });

    testWidgets('«اعمل حساب جديد» opens sign-up with the email prefilled',
        (tester) async {
      await tester.pumpWidget(
        const MaterialApp(
          home: CustomAuthScreen(
            initialMode: AuthMode.forgotPassword,
            debugStartOnForgotReset: true,
            debugInitialEmail: 'guest@example.com',
          ),
        ),
      );
      await tester.pump();

      await tester.tap(find.text('اعمل حساب جديد'));
      await tester.pump();

      expect(find.text('إنشاء حساب'), findsWidgets);
      expect(
        find.byWidgetPredicate(
          (widget) =>
              widget is TextField &&
              widget.controller?.text == 'guest@example.com',
        ),
        findsOneWidget,
      );
    });
  });
}
