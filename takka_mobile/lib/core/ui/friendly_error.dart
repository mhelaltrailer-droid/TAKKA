import 'package:clerk_auth/clerk_auth.dart' as clerk;
import 'package:flutter/material.dart';

const kFriendlyErrorMessage = '(حدث خطأ)';
const kFriendlyRetryLabel = 'إعادة المحاولة';

/// Shown after every forgot-password email submit, whether or not the account exists.
const kForgotPasswordGenericInfo =
    'لو الإيميل ده متسجّل عندنا، هيوصلك رمز تأكيد عليه خلال دقايق';

/// Shown when a forgot-password code is wrong, expired, or the account is unknown.
const kForgotPasswordInvalidCode = 'الرمز غلط أو انتهت صلاحيته';

/// Hint for verification-code fields (must not look pre-filled).
const kVerificationCodeHint = 'اكتب الرمز اللي وصلك';

int _clerkSnackbarSuppressUntilMs = 0;

/// Ignore Clerk's global snackbar for identifier-not-found / bad-code during
/// the forgot-password flow (those errors are handled inline, without revealing
/// whether the email is registered).
void suppressForgotPasswordClerkSnackbars({
  Duration duration = const Duration(seconds: 3),
}) {
  _clerkSnackbarSuppressUntilMs =
      DateTime.now().millisecondsSinceEpoch + duration.inMilliseconds;
}

/// Test-only: clear the temporary snackbar gate.
void resetForgotPasswordClerkSnackbarGate() {
  _clerkSnackbarSuppressUntilMs = 0;
}

bool shouldSuppressForgotPasswordClerkSnackbar(Object error) {
  final now = DateTime.now().millisecondsSinceEpoch;
  if (now > _clerkSnackbarSuppressUntilMs) {
    return false;
  }
  return isIdentifierNotFoundError(error) ||
      isInvalidVerificationCodeError(error);
}

List<String> _clerkErrorCodes(Object error) {
  if (error is! clerk.ClerkError) {
    return const [];
  }
  final serverErrors = error.errors?.errors ?? [];
  return [
    for (final item in serverErrors)
      if (item.code case final code?) code.toLowerCase(),
  ];
}

String _clerkErrorHaystack(Object error) {
  if (error is clerk.ClerkError) {
    return [
      error.toString(),
      error.argument ?? '',
      error.errors?.errorMessage ?? '',
      ..._clerkErrorCodes(error),
    ].join(' ').toLowerCase();
  }
  return error.toString().toLowerCase();
}

/// Clerk could not find an account for the identifier (email / username).
bool isIdentifierNotFoundError(Object error) {
  final codes = _clerkErrorCodes(error);
  final haystack = _clerkErrorHaystack(error);
  return codes.contains('form_identifier_not_found') ||
      codes.contains('identifier_not_found') ||
      haystack.contains("couldn't find your account") ||
      haystack.contains('could not find your account') ||
      haystack.contains("couldn't find an account") ||
      haystack.contains('identifier not found');
}

/// Verification / reset code is wrong or expired.
bool isInvalidVerificationCodeError(Object error) {
  final codes = _clerkErrorCodes(error);
  final haystack = _clerkErrorHaystack(error);
  return codes.contains('form_code_incorrect') ||
      codes.contains('form_code_expired') ||
      codes.contains('verification_failed') ||
      haystack.contains('incorrect code') ||
      haystack.contains('invalid code') ||
      haystack.contains('is incorrect') ||
      haystack.contains('code has expired') ||
      haystack.contains('expired code') ||
      haystack.contains('verification code');
}

/// Forgot-password email step: keep going (same generic copy) when Clerk
/// reports an unknown account. Network / other failures stay failures.
bool shouldContinueForgotPasswordAfterError(Object? error) {
  return error == null || isIdentifierNotFoundError(error);
}

/// Inline message for a failed code / new-password attempt.
String forgotPasswordResetErrorMessage(Object error) {
  if (isIdentifierNotFoundError(error) ||
      isInvalidVerificationCodeError(error)) {
    return kForgotPasswordInvalidCode;
  }
  return friendlyErrorMessage(error);
}

/// True for raw network/Clerk/exception dumps that must never reach customers.
bool isTechnicalErrorMessage(String message) {
  final lower = message.toLowerCase();
  return lower.contains('clientexception') ||
      lower.contains('socketexception') ||
      lower.contains('failed host lookup') ||
      lower.contains('external error') ||
      lower.contains('error received from server') ||
      lower.contains('http://') ||
      lower.contains('https://') ||
      lower.contains('uri=') ||
      lower.contains('errno') ||
      lower.contains('clerk.') ||
      message.contains('Exception:') ||
      message.contains('Error:');
}

String _unwrapErrorText(Object error) {
  if (error is clerk.ClerkError) {
    return clerkUserFacingMessage(error);
  }

  // Prefer plain message without Dart's "Exception:" / "Error:" prefix.
  if (error is Exception) {
    final full = error.toString().trim();
    if (full.startsWith('Exception: ')) {
      return full.substring('Exception: '.length).trim();
    }
  }
  if (error is Error) {
    final full = error.toString().trim();
    if (full.startsWith('Error: ')) {
      return full.substring('Error: '.length).trim();
    }
  }

  return error.toString().trim();
}

String friendlyErrorMessage([Object? error]) {
  if (error == null) {
    return kFriendlyErrorMessage;
  }
  if (error is clerk.ClerkError) {
    return clerkUserFacingMessage(error);
  }

  final raw = _unwrapErrorText(error);
  if (raw.isEmpty || isTechnicalErrorMessage(raw)) {
    return kFriendlyErrorMessage;
  }
  // Keep short Arabic app messages; still hide long dumps.
  if (raw.length > 120) {
    return kFriendlyErrorMessage;
  }
  return raw;
}

/// Map Clerk API / SDK errors to short Arabic copy for auth forms.
String clerkUserFacingMessage(clerk.ClerkError error) {
  final codes = _clerkErrorCodes(error);
  final haystack = _clerkErrorHaystack(error);

  if (isIdentifierNotFoundError(error)) {
    return 'بيانات الدخول غير صحيحة. تأكد من الإيميل وكلمة المرور.';
  }
  if (codes.contains('form_password_incorrect') ||
      (haystack.contains('password') &&
          (haystack.contains('incorrect') || haystack.contains('is invalid')))) {
    return 'كلمة المرور غير صحيحة.';
  }
  if (codes.contains('form_identifier_exists') ||
      haystack.contains('already been taken') ||
      haystack.contains('is taken') ||
      haystack.contains('identifier exists')) {
    return 'هذا البريد الإلكتروني مستخدم بالفعل. سجّل الدخول أو استخدم بريدًا آخر.';
  }
  if (codes.contains('form_password_pwned') ||
      haystack.contains('data breach') ||
      haystack.contains('found in an online')) {
    return 'كلمة المرور ضعيفة أو معروفة. اختر كلمة مرور أقوى.';
  }
  if (codes.contains('form_password_length_too_short') ||
      haystack.contains('at least 8')) {
    return 'كلمة المرور يجب أن تكون 8 أحرف على الأقل.';
  }
  if (codes.contains('form_code_incorrect') ||
      codes.contains('form_code_expired') ||
      haystack.contains('incorrect code') ||
      haystack.contains('is incorrect') ||
      haystack.contains('expired')) {
    return 'رمز التأكيد غير صحيح أو منتهي. أعد المحاولة أو اطلب رمزًا جديدًا.';
  }
  if (codes.contains('form_param_format_invalid') ||
      haystack.contains('is invalid') ||
      haystack.contains('valid email')) {
    return 'تحقق من صحة البريد الإلكتروني وحاول مجددًا.';
  }
  if (codes.contains('too_many_requests') ||
      haystack.contains('too many requests') ||
      haystack.contains('rate limit')) {
    return 'محاولات كثيرة. انتظر لحظات ثم أعد المحاولة.';
  }
  if (haystack.contains('password') && haystack.contains('match')) {
    return 'كلمة المرور وتأكيدها غير متطابقين.';
  }

  final raw = error.toString()
      .replaceAll(RegExp(r'\s*\(ERROR RECEIVED FROM SERVER\)\s*', caseSensitive: false), '')
      .replaceAll(RegExp(r'\s*\(EXTERNAL ERROR\)\s*', caseSensitive: false), '')
      .trim();
  if (raw.isNotEmpty &&
      !isTechnicalErrorMessage(raw) &&
      raw.length <= 120 &&
      // Never leak English Clerk copy; keep only already-Arabic messages.
      RegExp(r'[\u0600-\u06FF]').hasMatch(raw)) {
    return raw;
  }

  return kFriendlyErrorMessage;
}

/// SnackBar with unified copy — never shows raw exceptions/URLs.
///
/// Auto-dismisses even when a retry action is present (Flutter defaults to
/// persisting SnackBars that have an action).
void showFriendlyError(
  BuildContext context, {
  Object? error,
  VoidCallback? onRetry,
  Duration duration = const Duration(seconds: 5),
}) {
  final messenger = ScaffoldMessenger.maybeOf(context);
  if (messenger == null) {
    return;
  }

  messenger.clearSnackBars();
  messenger.showSnackBar(
    SnackBar(
      content: Text(friendlyErrorMessage(error)),
      duration: duration,
      persist: false,
      action: onRetry == null
          ? null
          : SnackBarAction(
              label: kFriendlyRetryLabel,
              onPressed: onRetry,
            ),
    ),
  );
}
