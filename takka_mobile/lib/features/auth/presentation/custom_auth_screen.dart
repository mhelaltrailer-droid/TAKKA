import 'dart:async';

import 'package:clerk_auth/clerk_auth.dart' as clerk;
import 'package:clerk_flutter/clerk_flutter.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../../core/links/external_link.dart';
import '../../../core/links/legal_links.dart';

import '../../../core/auth/passkey_auth_service.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/ui/friendly_error.dart';
import '../../../core/validation/phone.dart';

enum AuthMode { signIn, signUp, forgotPassword }

/// Custom Arabic auth UI mirrored with web (`admin` sign-in / sign-up forms).
class CustomAuthScreen extends StatefulWidget {
  const CustomAuthScreen({
    super.key,
    this.initialMode = AuthMode.signIn,
    @visibleForTesting this.debugStartOnForgotReset = false,
    @visibleForTesting this.debugInitialEmail,
  });

  final AuthMode initialMode;

  /// Test hook: open directly on the code / new-password step.
  final bool debugStartOnForgotReset;

  /// Test hook: prefill the email field.
  final String? debugInitialEmail;

  @override
  State<CustomAuthScreen> createState() => _CustomAuthScreenState();
}

class _CustomAuthScreenState extends State<CustomAuthScreen> {
  late AuthMode _mode;
  var _step = _SignUpStep.details;
  var _signInStep = _SignInStep.credentials;
  var _forgotStep = _ForgotStep.email;

  final _fullNameController = TextEditingController();
  final _phoneController = TextEditingController();
  final _emailController = TextEditingController();
  final _passwordController = TextEditingController();
  final _confirmPasswordController = TextEditingController();
  final _codeController = TextEditingController();
  final _passkeys = const PasskeyAuthService();

  String? _error;
  String? _info;
  var _isSubmitting = false;
  var _obscurePassword = true;
  var _obscureConfirmPassword = true;
  var _showPasskeySignIn = false;
  DateTime? _resendAvailableAt;
  Timer? _resendTicker;

  @override
  void initState() {
    super.initState();
    _mode = widget.initialMode;
    final debugEmail = widget.debugInitialEmail;
    if (debugEmail != null) {
      _emailController.text = debugEmail;
    }
    if (widget.debugStartOnForgotReset) {
      _forgotStep = _ForgotStep.reset;
      _info = kForgotPasswordGenericInfo;
    }
    WidgetsBinding.instance.addPostFrameCallback((_) {
      _refreshPasskeySignInVisibility();
    });
  }

  @override
  void dispose() {
    _fullNameController.dispose();
    _phoneController.dispose();
    _emailController.dispose();
    _passwordController.dispose();
    _confirmPasswordController.dispose();
    _codeController.dispose();
    _resendTicker?.cancel();
    super.dispose();
  }

  Future<void> _refreshPasskeySignInVisibility() async {
    if (!mounted) return;
    try {
      final authState = ClerkAuth.of(context, listen: false);
      final show = await _passkeys.shouldShowSignInButton(authState);
      if (mounted) {
        setState(() => _showPasskeySignIn = show);
      }
    } catch (_) {
      if (mounted) {
        setState(() => _showPasskeySignIn = false);
      }
    }
  }

  Future<void> _finishAuthenticated(ClerkAuthState authState) async {
    // Drop the "verifying…" state before passkey dialogs so OTP UI is not stuck.
    if (mounted) {
      setState(() => _isSubmitting = false);
    }
    await _maybeOfferPasskeyEnroll(authState);
    if (!mounted) return;
    Navigator.of(context).pop();
  }

  Future<void> _maybeOfferPasskeyEnroll(ClerkAuthState authState) async {
    if (!mounted) return;
    final shouldOffer = await _passkeys.shouldOfferEnroll(authState);
    if (!shouldOffer || !mounted) return;

    final choice = await showDialog<String>(
      context: context,
      barrierDismissible: false,
      builder: (dialogContext) {
        return AlertDialog(
          title: const Text('تفعيل الدخول بالبصمة؟'),
          content: const Text(
            'بعد التفعيل تقدر تدخل في المرات الجاية بالبصمة أو قفل الشاشة من غير ما تكتب كلمة المرور كل مرة.',
            style: TextStyle(height: 1.55),
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.of(dialogContext).pop('later'),
              child: const Text('لاحقًا'),
            ),
            FilledButton(
              onPressed: () => Navigator.of(dialogContext).pop('enable'),
              child: const Text('تفعيل'),
            ),
          ],
        );
      },
    );

    if (!mounted) return;
    if (choice == 'later') {
      await _passkeys.dismissEnrollPrompt();
      return;
    }
    if (choice != 'enable') return;

    // Keep a blocking loader while the OS passkey sheet should appear.
    if (!mounted) return;
    showDialog<void>(
      context: context,
      barrierDismissible: false,
      builder: (_) => const AlertDialog(
        content: Row(
          children: [
            CircularProgressIndicator(),
            SizedBox(width: 16),
            Expanded(
              child: Text(
                'انتظر نافذة البصمة / قفل الشاشة على الجهاز…',
                style: TextStyle(height: 1.45),
              ),
            ),
          ],
        ),
      ),
    );

    Object? enrollError;
    try {
      // Call enroll directly (not safelyCall) so we always surface failures.
      await _passkeys.enroll(authState);
    } catch (error) {
      enrollError = error;
    }

    if (mounted) {
      Navigator.of(context).pop(); // close loader
    }
    if (!mounted) return;

    if (enrollError != null) {
      final message = enrollError is PasskeyEnrollException
          ? enrollError.message
          : friendlyErrorMessage(enrollError);
      await showDialog<void>(
        context: context,
        builder: (dialogContext) {
          return AlertDialog(
            title: const Text('تعذر تفعيل البصمة'),
            content: Text(
              message,
              style: const TextStyle(height: 1.55),
            ),
            actions: [
              FilledButton(
                onPressed: () => Navigator.of(dialogContext).pop(),
                child: const Text('حسنًا'),
              ),
            ],
          );
        },
      );
      return;
    }

    if (!mounted) return;
    setState(() => _showPasskeySignIn = true);
    await showDialog<void>(
      context: context,
      builder: (dialogContext) {
        return AlertDialog(
          title: const Text('تم التفعيل'),
          content: const Text(
            'الدخول بالبصمة جاهز. بعد تسجيل الخروج ستجد زر «دخول بالبصمة» في شاشة تسجيل الدخول.',
            style: TextStyle(height: 1.55),
          ),
          actions: [
            FilledButton(
              onPressed: () => Navigator.of(dialogContext).pop(),
              child: const Text('حسنًا'),
            ),
          ],
        );
      },
    );
  }

  Future<void> _submitPasskeySignIn() async {
    final authState = ClerkAuth.of(context, listen: false);
    setState(() {
      _isSubmitting = true;
      _error = null;
      _info = null;
    });

    try {
      await authState.safelyCall(
        context,
        () => _passkeys.signIn(authState),
        onError: (error) {
          if (mounted) {
            setState(() => _error = _messageFromClerkError(error));
          }
        },
      );

      if (!mounted) return;
      if (authState.user != null) {
        await _finishAuthenticated(authState);
        return;
      }
      if (_error == null) {
        setState(() {
          _error = 'تعذر الدخول بالبصمة. استخدم الإيميل وكلمة المرور.';
        });
      }
    } catch (error) {
      if (mounted) {
        setState(() => _error = friendlyErrorMessage(error));
      }
    } finally {
      if (mounted) {
        setState(() => _isSubmitting = false);
      }
    }
  }

  void _switchMode(AuthMode mode) {
    setState(() {
      _mode = mode;
      _step = _SignUpStep.details;
      _signInStep = _SignInStep.credentials;
      _forgotStep = _ForgotStep.email;
      _error = null;
      _info = null;
      _codeController.clear();
      _confirmPasswordController.clear();
      if (mode != AuthMode.signIn) {
        _passwordController.clear();
      }
    });
  }

  Future<void> _submitSignIn() async {
    final email = _emailController.text.trim();
    final password = _passwordController.text;
    if (email.isEmpty || !email.contains('@')) {
      setState(() => _error = 'أدخل بريدًا إلكترونيًا صالحًا.');
      return;
    }
    if (password.isEmpty) {
      setState(() => _error = 'أدخل كلمة المرور.');
      return;
    }

    final authState = ClerkAuth.of(context, listen: false);
    setState(() {
      _isSubmitting = true;
      _error = null;
      _info = null;
    });

    try {
      await authState.safelyCall(
        context,
        () async {
          await authState.attemptSignIn(
            strategy: clerk.Strategy.password,
            identifier: email,
            password: password,
          );

          // Native apps often require Clerk client-trust email code after password.
          final signIn = authState.signIn;
          if (authState.user == null && signIn != null && signIn.needsFactor) {
            await authState.attemptSignIn(strategy: clerk.Strategy.emailCode);
          }
        },
        onError: (error) {
          if (mounted) {
            setState(() => _error = _messageFromClerkError(error));
          }
        },
      );

      if (!mounted) return;
      if (authState.user != null) {
        await _finishAuthenticated(authState);
        return;
      }

      if (_error != null) {
        return;
      }

      final signIn = authState.signIn;
      if (signIn != null && signIn.needsFactor) {
        setState(() {
          _signInStep = _SignInStep.verify;
          _info = 'أرسلنا رمز تأكيد إلى بريدك لإكمال تسجيل الدخول من التطبيق.';
          _codeController.clear();
        });
        return;
      }

      setState(() {
        _error =
            'تعذر إكمال تسجيل الدخول${signIn != null ? ' (${signIn.status.name})' : ''}. تحقق من البيانات أو جرّب إعادة تعيين كلمة المرور.';
      });
    } catch (error) {
      if (mounted) {
        setState(() => _error = friendlyErrorMessage(error));
      }
    } finally {
      if (mounted) {
        setState(() => _isSubmitting = false);
      }
    }
  }

  Future<void> _submitSignInVerify() async {
    final code = _codeController.text.trim();
    if (code.isEmpty) {
      setState(() => _error = 'أدخل رمز التأكيد.');
      return;
    }

    final authState = ClerkAuth.of(context, listen: false);
    setState(() {
      _isSubmitting = true;
      _error = null;
      _info = null;
    });

    try {
      await authState.safelyCall(
        context,
        () async {
          await authState.attemptSignIn(
            strategy: clerk.Strategy.emailCode,
            code: code,
          );
        },
        onError: (error) {
          if (mounted) {
            setState(() => _error = _messageFromClerkError(error));
          }
        },
      );

      if (!mounted) return;
      if (authState.user != null) {
        await _finishAuthenticated(authState);
        return;
      }

      if (_error == null) {
        setState(() {
          _error = 'لم يكتمل التحقق بعد. تأكد من الرمز وحاول مجددًا.';
        });
      }
    } catch (error) {
      if (mounted) {
        setState(() => _error = friendlyErrorMessage(error));
      }
    } finally {
      if (mounted) {
        setState(() => _isSubmitting = false);
      }
    }
  }

  void _armResendCooldown([
    Duration duration = const Duration(seconds: 45),
  ]) {
    _resendTicker?.cancel();
    _resendAvailableAt = DateTime.now().add(duration);
    _resendTicker = Timer.periodic(const Duration(seconds: 1), (timer) {
      if (!mounted) {
        timer.cancel();
        return;
      }
      setState(() {});
      if (_resendSecondsLeft <= 0) {
        timer.cancel();
      }
    });
  }

  int get _resendSecondsLeft {
    final until = _resendAvailableAt;
    if (until == null) {
      return 0;
    }
    final seconds = until.difference(DateTime.now()).inSeconds;
    return seconds > 0 ? seconds : 0;
  }

  void _dismissClerkSnackbars() {
    _clearTransientErrors();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) {
        _clearTransientErrors();
      }
    });
  }

  Future<void> _submitForgotEmail({bool fromResend = false}) async {
    final email = _emailController.text.trim();
    if (email.isEmpty || !email.contains('@')) {
      setState(() => _error = 'أدخل بريدًا إلكترونيًا صالحًا.');
      return;
    }

    final authState = ClerkAuth.of(context, listen: false);
    setState(() {
      _isSubmitting = true;
      _error = null;
      if (!fromResend) {
        _info = null;
      }
    });

    suppressForgotPasswordClerkSnackbars();
    Object? streamedError;
    final errorSub = authState.errorStream.listen((error) {
      streamedError = error;
    });

    try {
      await authState.safelyCall(
        context,
        () async {
          await authState.initiatePasswordReset(
            identifier: email,
            strategy: clerk.Strategy.resetPasswordEmailCode,
          );
        },
        onError: (error) {
          streamedError ??= error;
        },
      );

      if (!mounted) return;
      final error = streamedError;
      if (!shouldContinueForgotPasswordAfterError(error)) {
        setState(() => _error = friendlyErrorMessage(error));
        return;
      }

      setState(() {
        _forgotStep = _ForgotStep.reset;
        _info = kForgotPasswordGenericInfo;
        _error = null;
        if (!fromResend) {
          _codeController.clear();
          _passwordController.clear();
          _confirmPasswordController.clear();
        }
      });
      _armResendCooldown();
      _dismissClerkSnackbars();
    } catch (error) {
      if (!mounted) return;
      if (shouldContinueForgotPasswordAfterError(error)) {
        setState(() {
          _forgotStep = _ForgotStep.reset;
          _info = kForgotPasswordGenericInfo;
          _error = null;
          if (!fromResend) {
            _codeController.clear();
            _passwordController.clear();
            _confirmPasswordController.clear();
          }
        });
        _armResendCooldown();
        _dismissClerkSnackbars();
      } else {
        setState(() => _error = friendlyErrorMessage(error));
      }
    } finally {
      await errorSub.cancel();
      if (mounted) {
        setState(() => _isSubmitting = false);
      }
    }
  }

  Future<void> _submitForgotReset() async {
    final password = _passwordController.text;
    final confirm = _confirmPasswordController.text;
    final code = _codeController.text.trim();

    if (code.isEmpty) {
      setState(() => _error = 'أدخل رمز التأكيد.');
      return;
    }
    if (password.length < 8) {
      setState(() => _error = 'كلمة المرور يجب أن تكون 8 أحرف على الأقل.');
      return;
    }
    if (password != confirm) {
      setState(() => _error = 'تأكيد كلمة المرور غير متطابق.');
      return;
    }

    final authState = ClerkAuth.of(context, listen: false);
    setState(() {
      _isSubmitting = true;
      _error = null;
    });

    suppressForgotPasswordClerkSnackbars();
    Object? streamedError;
    final errorSub = authState.errorStream.listen((error) {
      streamedError = error;
    });

    try {
      await authState.safelyCall(
        context,
        () async {
          await authState.attemptSignIn(
            strategy: clerk.Strategy.resetPasswordEmailCode,
            identifier: _emailController.text.trim(),
            password: password,
            code: code,
          );
        },
        onError: (error) {
          streamedError ??= error;
        },
      );

      if (!mounted) return;
      if (authState.user != null) {
        await _finishAuthenticated(authState);
      } else {
        final error = streamedError;
        setState(() {
          _error = error == null
              ? 'تعذر إكمال إعادة تعيين كلمة المرور.'
              : forgotPasswordResetErrorMessage(error);
        });
        _dismissClerkSnackbars();
      }
    } catch (error) {
      if (mounted) {
        setState(() => _error = forgotPasswordResetErrorMessage(error));
        _dismissClerkSnackbars();
      }
    } finally {
      await errorSub.cancel();
      if (mounted) {
        setState(() => _isSubmitting = false);
      }
    }
  }

  void _clearTransientErrors() {
    ScaffoldMessenger.maybeOf(context)?.clearSnackBars();
  }

  String _messageFromClerkError(clerk.ClerkError error) =>
      clerkUserFacingMessage(error);

  Future<void> _submitSignUpDetails() async {
    final phoneError = phoneValidationMessage(_phoneController.text);
    if (phoneError != null) {
      setState(() => _error = phoneError);
      return;
    }

    final fullName = _fullNameController.text.trim();
    if (fullName.length < 3) {
      setState(() => _error = 'الاسم مطلوب بالكامل.');
      return;
    }

    final password = _passwordController.text;
    if (password.length < 8) {
      setState(() => _error = 'كلمة المرور يجب أن تكون 8 أحرف على الأقل.');
      return;
    }

    final parts = fullName.split(RegExp(r'\s+'));
    final firstName = parts.first;
    final lastName = parts.length > 1 ? parts.sublist(1).join(' ') : '-';
    final localPhone = normalizePhone(_phoneController.text);

    final authState = ClerkAuth.of(context, listen: false);
    setState(() {
      _isSubmitting = true;
      _error = null;
      _info = null;
    });
    _clearTransientErrors();

    // ClerkErrorListener swallows API failures into a stream (no throw). Capture
    // them so we never open the verify step when prepare_verification failed.
    clerk.ClerkError? streamedError;
    final errorSub = ClerkAuth.errorStreamOf(context).listen((error) {
      streamedError = error;
    });

    try {
      await authState.safelyCall(
        context,
        () async {
          await authState.attemptSignUp(
            strategy: clerk.Strategy.password,
            emailAddress: _emailController.text.trim(),
            password: password,
            passwordConfirmation: password,
            firstName: firstName,
            lastName: lastName,
            metadata: {'egyptianPhone': localPhone},
          );

          final signUp = authState.signUp;
          if (signUp != null &&
              signUp.unverified(clerk.Field.emailAddress) &&
              !signUp.isVerifying(clerk.Strategy.emailCode)) {
            await authState.attemptSignUp(strategy: clerk.Strategy.emailCode);
          }
        },
        onError: (error) {
          streamedError ??= error;
          if (mounted) {
            setState(() => _error = _messageFromClerkError(error));
          }
        },
      );

      if (!mounted) return;
      _clearTransientErrors();

      if (authState.user != null) {
        await _finishAuthenticated(authState);
        return;
      }

      final signUp = authState.signUp;
      final codePrepared =
          signUp != null && signUp.isVerifying(clerk.Strategy.emailCode);

      if (codePrepared && streamedError == null && _error == null) {
        setState(() {
          _step = _SignUpStep.verify;
          _codeController.clear();
          _info = 'أرسلنا رمز التأكيد إلى ${_emailController.text.trim()}.';
        });
        return;
      }

      setState(() {
        _error = _error ??
            (streamedError != null
                ? _messageFromClerkError(streamedError!)
                : 'تعذر إرسال رمز التأكيد إلى البريد. تحقق من البيانات وحاول مجددًا.');
      });
    } catch (error) {
      if (mounted) {
        setState(() => _error = friendlyErrorMessage(error));
      }
    } finally {
      await errorSub.cancel();
      if (mounted) {
        setState(() => _isSubmitting = false);
      }
    }
  }

  Future<void> _resendSignUpCode() async {
    final authState = ClerkAuth.of(context, listen: false);
    setState(() {
      _isSubmitting = true;
      _error = null;
      _info = null;
    });
    _clearTransientErrors();

    clerk.ClerkError? streamedError;
    final errorSub = ClerkAuth.errorStreamOf(context).listen((error) {
      streamedError = error;
    });

    try {
      await authState.safelyCall(
        context,
        () async {
          if (authState.signUp?.isVerifying(clerk.Strategy.emailCode) == true) {
            await authState.resendCode(clerk.Strategy.emailCode);
          } else {
            await authState.attemptSignUp(strategy: clerk.Strategy.emailCode);
          }
        },
        onError: (error) {
          streamedError ??= error;
          if (mounted) {
            setState(() => _error = _messageFromClerkError(error));
          }
        },
      );

      if (!mounted) return;
      _clearTransientErrors();

      final prepared =
          authState.signUp?.isVerifying(clerk.Strategy.emailCode) == true;
      if (prepared && streamedError == null && _error == null) {
        setState(() {
          _info = 'تم إرسال رمز جديد إلى ${_emailController.text.trim()}.';
        });
        return;
      }

      setState(() {
        _error = _error ??
            (streamedError != null
                ? _messageFromClerkError(streamedError!)
                : 'تعذر إعادة إرسال الرمز الآن. حاول بعد لحظات.');
      });
    } catch (error) {
      if (mounted) {
        setState(() => _error = friendlyErrorMessage(error));
      }
    } finally {
      await errorSub.cancel();
      if (mounted) {
        setState(() => _isSubmitting = false);
      }
    }
  }

  Future<void> _submitVerification() async {
    final authState = ClerkAuth.of(context, listen: false);
    setState(() {
      _isSubmitting = true;
      _error = null;
    });
    _clearTransientErrors();

    clerk.ClerkError? streamedError;
    final errorSub = ClerkAuth.errorStreamOf(context).listen((error) {
      streamedError = error;
    });

    try {
      await authState.safelyCall(
        context,
        () async {
          await authState.attemptSignUp(
            strategy: clerk.Strategy.emailCode,
            code: _codeController.text.trim(),
          );
        },
        onError: (error) {
          streamedError ??= error;
          if (mounted) {
            setState(() => _error = _messageFromClerkError(error));
          }
        },
      );

      if (!mounted) return;
      _clearTransientErrors();

      if (authState.user != null) {
        await _finishAuthenticated(authState);
      } else {
        setState(() {
          _error = _error ??
              (streamedError != null
                  ? _messageFromClerkError(streamedError!)
                  : 'لم يكتمل التحقق بعد. تأكد من الرمز وحاول مجددًا.');
        });
      }
    } catch (error) {
      if (mounted) {
        setState(() => _error = friendlyErrorMessage(error));
      }
    } finally {
      await errorSub.cancel();
      if (mounted) {
        setState(() => _isSubmitting = false);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final isSignUp = _mode == AuthMode.signUp;
    final isForgot = _mode == AuthMode.forgotPassword;
    final isSignIn = _mode == AuthMode.signIn;
    final showingSignUpVerify = isSignUp && _step == _SignUpStep.verify;
    final showingSignInVerify =
        isSignIn && _signInStep == _SignInStep.verify;
    final showingVerify = showingSignUpVerify || showingSignInVerify;
    final showingForgotReset = isForgot && _forgotStep == _ForgotStep.reset;

    final title = showingSignInVerify
        ? 'تأكيد تسجيل الدخول'
        : showingSignUpVerify
            ? 'تأكيد الحساب'
            : showingForgotReset
                ? 'تعيين كلمة مرور جديدة'
                : isForgot
                    ? 'نسيت كلمة المرور'
                    : isSignUp
                        ? 'إنشاء حساب'
                        : 'تسجيل الدخول';

    final subtitle = showingSignInVerify
        ? 'لحماية حسابك أرسلنا رمز تأكيد إلى ${_emailController.text.trim()}. أدخله لإكمال الدخول من التطبيق.'
        : showingSignUpVerify
            ? 'أرسلنا رمز التأكيد إلى بريدك الإلكتروني. أدخله لإكمال إنشاء الحساب.'
            : showingForgotReset
                ? 'أدخل رمز التأكيد وكلمة المرور الجديدة.'
                : isForgot
                    ? 'أدخل بريدك الإلكتروني وسنرسل رمزًا لإعادة تعيين كلمة المرور.'
                    : isSignUp
                        ? 'أدخل رقم هاتفك والاسم والإيميل. رمز التأكيد سيصل على البريد الإلكتروني.'
                        : 'ادخل بالإيميل وكلمة المرور لمتابعة طلباتك أو إدارة مطبخك.';

    return Scaffold(
      backgroundColor: TakkaColors.cream,
      appBar: AppBar(
        backgroundColor: TakkaColors.cream,
        leading: IconButton(
          icon: const Icon(Icons.close_rounded),
          onPressed: () {
            if (showingSignInVerify) {
              setState(() {
                _signInStep = _SignInStep.credentials;
                _error = null;
                _info = null;
                _codeController.clear();
              });
              return;
            }
            Navigator.of(context).pop();
          },
        ),
      ),
      body: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsets.fromLTRB(20, 8, 20, 28),
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 440),
              child: Card(
                child: Padding(
                  padding: const EdgeInsets.all(24),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      Text(
                        title,
                        textAlign: TextAlign.center,
                        style: theme.textTheme.headlineSmall?.copyWith(
                          fontWeight: FontWeight.w800,
                        ),
                      ),
                      const SizedBox(height: 10),
                      Text(
                        subtitle,
                        textAlign: TextAlign.center,
                        style: theme.textTheme.bodyMedium?.copyWith(
                          color: TakkaColors.muted,
                          height: 1.65,
                        ),
                      ),
                      const SizedBox(height: 22),
                      if (showingVerify)
                        ..._buildVerifyFields(
                          onSubmit: showingSignInVerify
                              ? _submitSignInVerify
                              : _submitVerification,
                        )
                      else if (showingForgotReset)
                        ..._buildForgotResetFields()
                      else if (isForgot)
                        ..._buildForgotEmailFields()
                      else if (isSignUp)
                        ..._buildSignUpFields()
                      else
                        ..._buildSignInFields(),
                      if (_info != null) ...[
                        const SizedBox(height: 12),
                        Text(
                          _info!,
                          style: const TextStyle(
                            color: Color(0xFF2E7D32),
                            height: 1.45,
                          ),
                        ),
                      ],
                      if (_error != null) ...[
                        const SizedBox(height: 12),
                        Text(
                          _error!,
                          style: const TextStyle(
                            color: Color(0xFFC62828),
                            height: 1.45,
                          ),
                        ),
                      ],
                      const SizedBox(height: 18),
                      FilledButton(
                        onPressed: _isSubmitting
                            ? null
                            : () {
                                if (showingSignInVerify) {
                                  _submitSignInVerify();
                                } else if (showingSignUpVerify) {
                                  _submitVerification();
                                } else if (showingForgotReset) {
                                  _submitForgotReset();
                                } else if (isForgot) {
                                  _submitForgotEmail();
                                } else if (isSignUp) {
                                  _submitSignUpDetails();
                                } else {
                                  _submitSignIn();
                                }
                              },
                        child: Text(
                          _isSubmitting
                              ? (showingVerify || showingForgotReset
                                  ? 'جارٍ التحقق...'
                                  : isForgot
                                      ? 'جارٍ الإرسال...'
                                      : isSignUp
                                          ? 'جارٍ إنشاء الحساب...'
                                          : 'جارٍ الدخول...')
                              : (showingSignInVerify
                                  ? 'تأكيد الدخول'
                                  : showingSignUpVerify
                                      ? 'تأكيد الحساب'
                                      : showingForgotReset
                                          ? 'تعيين كلمة المرور'
                                          : isForgot
                                              ? 'إرسال رمز إعادة التعيين'
                                              : isSignUp
                                                  ? 'متابعة'
                                                  : 'تسجيل الدخول'),
                        ),
                      ),
                      if (showingSignUpVerify) ...[
                        const SizedBox(height: 10),
                        TextButton(
                          onPressed: _isSubmitting ? null : _resendSignUpCode,
                          child: const Text(
                            'إعادة إرسال الرمز',
                            style: TextStyle(fontWeight: FontWeight.w800),
                          ),
                        ),
                      ],
                      if (!showingVerify) ...[
                        const SizedBox(height: 16),
                        if (isForgot)
                          TextButton(
                            onPressed: _isSubmitting
                                ? null
                                : () => _switchMode(AuthMode.signIn),
                            child: const Text(
                              'العودة لتسجيل الدخول',
                              style: TextStyle(fontWeight: FontWeight.w800),
                            ),
                          )
                        else
                          Wrap(
                            alignment: WrapAlignment.center,
                            crossAxisAlignment: WrapCrossAlignment.center,
                            children: [
                              Text(
                                isSignUp
                                    ? 'لديك حساب بالفعل؟ '
                                    : 'ليس لديك حساب؟ ',
                                style: theme.textTheme.bodyMedium?.copyWith(
                                  color: TakkaColors.muted,
                                ),
                              ),
                              TextButton(
                                onPressed: _isSubmitting
                                    ? null
                                    : () => _switchMode(
                                          isSignUp
                                              ? AuthMode.signIn
                                              : AuthMode.signUp,
                                        ),
                                style: TextButton.styleFrom(
                                  foregroundColor: TakkaColors.secondary,
                                  padding: EdgeInsets.zero,
                                  minimumSize: Size.zero,
                                  tapTargetSize:
                                      MaterialTapTargetSize.shrinkWrap,
                                ),
                                child: Text(
                                  isSignUp ? 'تسجيل الدخول' : 'إنشاء حساب',
                                  style: const TextStyle(
                                    fontWeight: FontWeight.w800,
                                  ),
                                ),
                              ),
                            ],
                          ),
                        const SizedBox(height: 12),
                        Wrap(
                          alignment: WrapAlignment.center,
                          crossAxisAlignment: WrapCrossAlignment.center,
                          spacing: 6,
                          children: [
                            TextButton(
                              onPressed: _isSubmitting
                                  ? null
                                  : () => openExternalLink(
                                        context,
                                        LegalLinks.privacy,
                                      ),
                              style: TextButton.styleFrom(
                                foregroundColor: TakkaColors.secondary,
                                padding: EdgeInsets.zero,
                                minimumSize: Size.zero,
                                tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                              ),
                              child: const Text(
                                'سياسة الخصوصية',
                                style: TextStyle(
                                  fontWeight: FontWeight.w700,
                                  fontSize: 12,
                                  decoration: TextDecoration.underline,
                                ),
                              ),
                            ),
                            Text(
                              '·',
                              style: TextStyle(color: TakkaColors.muted),
                            ),
                            TextButton(
                              onPressed: _isSubmitting
                                  ? null
                                  : () => openExternalLink(
                                        context,
                                        LegalLinks.terms,
                                      ),
                              style: TextButton.styleFrom(
                                foregroundColor: TakkaColors.secondary,
                                padding: EdgeInsets.zero,
                                minimumSize: Size.zero,
                                tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                              ),
                              child: const Text(
                                'شروط الاستخدام',
                                style: TextStyle(
                                  fontWeight: FontWeight.w700,
                                  fontSize: 12,
                                  decoration: TextDecoration.underline,
                                ),
                              ),
                            ),
                            Text(
                              '·',
                              style: TextStyle(color: TakkaColors.muted),
                            ),
                            TextButton(
                              onPressed: _isSubmitting
                                  ? null
                                  : () => openExternalLink(
                                        context,
                                        LegalLinks.deleteAccount,
                                      ),
                              style: TextButton.styleFrom(
                                foregroundColor: TakkaColors.secondary,
                                padding: EdgeInsets.zero,
                                minimumSize: Size.zero,
                                tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                              ),
                              child: const Text(
                                'حذف الحساب',
                                style: TextStyle(
                                  fontWeight: FontWeight.w700,
                                  fontSize: 12,
                                  decoration: TextDecoration.underline,
                                ),
                              ),
                            ),
                          ],
                        ),
                      ],
                    ],
                  ),
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }

  List<Widget> _buildSignInFields() {
    return [
      if (_showPasskeySignIn) ...[
        OutlinedButton.icon(
          onPressed: _isSubmitting ? null : _submitPasskeySignIn,
          icon: const Icon(Icons.fingerprint_rounded),
          label: const Text('دخول بالبصمة'),
          style: OutlinedButton.styleFrom(
            padding: const EdgeInsets.symmetric(vertical: 14),
          ),
        ),
        const SizedBox(height: 14),
        Row(
          children: [
            const Expanded(child: Divider()),
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 10),
              child: Text(
                'أو',
                style: TextStyle(color: Colors.grey.shade700),
              ),
            ),
            const Expanded(child: Divider()),
          ],
        ),
        const SizedBox(height: 14),
      ],
      _LabeledField(
        label: 'البريد الإلكتروني',
        child: TextField(
          controller: _emailController,
          keyboardType: TextInputType.emailAddress,
          textInputAction: TextInputAction.next,
          decoration: const InputDecoration(hintText: 'name@email.com'),
        ),
      ),
      const SizedBox(height: 14),
      _LabeledField(
        label: 'كلمة المرور',
        child: TextField(
          controller: _passwordController,
          obscureText: _obscurePassword,
          textInputAction: TextInputAction.done,
          onSubmitted: (_) {
            if (!_isSubmitting) _submitSignIn();
          },
          decoration: InputDecoration(
            suffixIcon: IconButton(
              tooltip: _obscurePassword ? 'إظهار كلمة المرور' : 'إخفاء كلمة المرور',
              onPressed: () {
                setState(() => _obscurePassword = !_obscurePassword);
              },
              icon: Icon(
                _obscurePassword
                    ? Icons.visibility_outlined
                    : Icons.visibility_off_outlined,
              ),
            ),
          ),
        ),
      ),
      Align(
        alignment: AlignmentDirectional.centerStart,
        child: TextButton(
          onPressed: _isSubmitting
              ? null
              : () => _switchMode(AuthMode.forgotPassword),
          style: TextButton.styleFrom(
            foregroundColor: TakkaColors.secondary,
            padding: const EdgeInsets.only(top: 8),
            minimumSize: Size.zero,
            tapTargetSize: MaterialTapTargetSize.shrinkWrap,
          ),
          child: const Text(
            'نسيت كلمة المرور؟',
            style: TextStyle(fontWeight: FontWeight.w800, fontSize: 13),
          ),
        ),
      ),
    ];
  }

  List<Widget> _buildForgotEmailFields() {
    return [
      _LabeledField(
        label: 'البريد الإلكتروني',
        child: TextField(
          controller: _emailController,
          keyboardType: TextInputType.emailAddress,
          textInputAction: TextInputAction.done,
          decoration: const InputDecoration(hintText: 'name@email.com'),
          onSubmitted: (_) {
            if (!_isSubmitting) _submitForgotEmail();
          },
        ),
      ),
    ];
  }

  List<Widget> _buildForgotResetFields() {
    return [
      _LabeledField(
        label: 'رمز التأكيد',
        child: TextField(
          controller: _codeController,
          keyboardType: TextInputType.number,
          textInputAction: TextInputAction.next,
          inputFormatters: [FilteringTextInputFormatter.digitsOnly],
          decoration: const InputDecoration(hintText: kVerificationCodeHint),
        ),
      ),
      const SizedBox(height: 8),
      TextButton(
        onPressed: (_isSubmitting || _resendSecondsLeft > 0)
            ? null
            : () => _submitForgotEmail(fromResend: true),
        child: Text(
          _resendSecondsLeft > 0
              ? 'ابعت الرمز تاني ($_resendSecondsLeft)'
              : 'ابعت الرمز تاني',
          style: const TextStyle(fontWeight: FontWeight.w800),
        ),
      ),
      TextButton(
        onPressed: _isSubmitting
            ? null
            : () => _switchMode(AuthMode.signUp),
        child: const Text(
          'اعمل حساب جديد',
          style: TextStyle(fontWeight: FontWeight.w800),
        ),
      ),
      const SizedBox(height: 14),
      _LabeledField(
        label: 'كلمة المرور الجديدة',
        child: TextField(
          controller: _passwordController,
          obscureText: _obscurePassword,
          textInputAction: TextInputAction.next,
          decoration: InputDecoration(
            hintText: '8 أحرف على الأقل',
            suffixIcon: IconButton(
              tooltip:
                  _obscurePassword ? 'إظهار كلمة المرور' : 'إخفاء كلمة المرور',
              onPressed: () {
                setState(() => _obscurePassword = !_obscurePassword);
              },
              icon: Icon(
                _obscurePassword
                    ? Icons.visibility_outlined
                    : Icons.visibility_off_outlined,
              ),
            ),
          ),
        ),
      ),
      const SizedBox(height: 14),
      _LabeledField(
        label: 'تأكيد كلمة المرور',
        child: TextField(
          controller: _confirmPasswordController,
          obscureText: _obscureConfirmPassword,
          textInputAction: TextInputAction.done,
          decoration: InputDecoration(
            suffixIcon: IconButton(
              tooltip: _obscureConfirmPassword
                  ? 'إظهار كلمة المرور'
                  : 'إخفاء كلمة المرور',
              onPressed: () {
                setState(
                  () => _obscureConfirmPassword = !_obscureConfirmPassword,
                );
              },
              icon: Icon(
                _obscureConfirmPassword
                    ? Icons.visibility_outlined
                    : Icons.visibility_off_outlined,
              ),
            ),
          ),
          onSubmitted: (_) {
            if (!_isSubmitting) _submitForgotReset();
          },
        ),
      ),
    ];
  }

  List<Widget> _buildSignUpFields() {
    return [
      _LabeledField(
        label: 'الاسم الكامل',
        child: TextField(
          controller: _fullNameController,
          textInputAction: TextInputAction.next,
          decoration: const InputDecoration(hintText: '(الاسم +اللقب)'),
        ),
      ),
      const SizedBox(height: 14),
      _LabeledField(
        label: 'رقم الهاتف',
        child: TextField(
          controller: _phoneController,
          keyboardType: TextInputType.phone,
          textInputAction: TextInputAction.next,
          inputFormatters: [
            FilteringTextInputFormatter.digitsOnly,
            LengthLimitingTextInputFormatter(11),
          ],
          decoration: const InputDecoration(hintText: '01*********'),
        ),
      ),
      const SizedBox(height: 14),
      _LabeledField(
        label: 'البريد الإلكتروني',
        child: TextField(
          controller: _emailController,
          keyboardType: TextInputType.emailAddress,
          textInputAction: TextInputAction.next,
          decoration: const InputDecoration(hintText: 'name@email.com'),
        ),
      ),
      const SizedBox(height: 14),
      _LabeledField(
        label: 'كلمة المرور',
        child: TextField(
          controller: _passwordController,
          obscureText: _obscurePassword,
          textInputAction: TextInputAction.done,
          decoration: InputDecoration(
            hintText: '8 أحرف على الأقل',
            suffixIcon: IconButton(
              tooltip: _obscurePassword ? 'إظهار كلمة المرور' : 'إخفاء كلمة المرور',
              onPressed: () {
                setState(() => _obscurePassword = !_obscurePassword);
              },
              icon: Icon(
                _obscurePassword
                    ? Icons.visibility_outlined
                    : Icons.visibility_off_outlined,
              ),
            ),
          ),
        ),
      ),
    ];
  }

  List<Widget> _buildVerifyFields({required VoidCallback onSubmit}) {
    return [
      _LabeledField(
        label: 'رمز التأكيد',
        child: TextField(
          controller: _codeController,
          keyboardType: TextInputType.number,
          textInputAction: TextInputAction.done,
          inputFormatters: [FilteringTextInputFormatter.digitsOnly],
          decoration: const InputDecoration(hintText: kVerificationCodeHint),
          onSubmitted: (_) {
            if (!_isSubmitting) onSubmit();
          },
        ),
      ),
    ];
  }
}

enum _SignUpStep { details, verify }

enum _SignInStep { credentials, verify }

enum _ForgotStep { email, reset }

class _LabeledField extends StatelessWidget {
  const _LabeledField({
    required this.label,
    required this.child,
  });

  final String label;
  final Widget child;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text(
          label,
          style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                fontWeight: FontWeight.w700,
              ),
        ),
        const SizedBox(height: 8),
        child,
      ],
    );
  }
}
