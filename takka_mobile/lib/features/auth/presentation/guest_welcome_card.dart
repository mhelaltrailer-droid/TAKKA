import 'package:flutter/material.dart';

import '../../../core/theme/app_theme.dart';
import 'custom_auth_screen.dart';
import 'guest_auth_flow.dart';

const guestWelcomeTitle = 'أهلًا بيك في تكّة!';
const guestWelcomeBody =
    'سجّل دخول أو اعمل حساب عشان تطلب أكل بيتي أو تنضم كمطبخ';

/// Tablya-style welcome card at the top of the guest home: two buttons side
/// by side. Either one opens «هتستخدم تكّة إزاي؟» first.
class GuestWelcomeCard extends StatelessWidget {
  const GuestWelcomeCard({super.key, this.onSignIn, this.onSignUp});

  /// Overrides for tests; by default they start the guest auth flow.
  final VoidCallback? onSignIn;
  final VoidCallback? onSignUp;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);

    return Container(
      padding: const EdgeInsets.all(22),
      decoration: BoxDecoration(
        gradient: const LinearGradient(
          begin: Alignment.topRight,
          end: Alignment.bottomLeft,
          colors: [TakkaColors.deep, Color(0xFF3A2419), TakkaColors.secondary],
        ),
        borderRadius: BorderRadius.circular(30),
        boxShadow: [
          BoxShadow(
            color: TakkaColors.secondary.withValues(alpha: 0.25),
            blurRadius: 24,
            offset: const Offset(0, 12),
          ),
        ],
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              ClipRRect(
                borderRadius: BorderRadius.circular(14),
                child: Image.asset(
                  'assets/branding/takka_icon.png',
                  width: 44,
                  height: 44,
                  fit: BoxFit.cover,
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Text(
                  guestWelcomeTitle,
                  style: theme.textTheme.titleLarge?.copyWith(
                    color: Colors.white,
                    fontWeight: FontWeight.w900,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 14),
          Text(
            guestWelcomeBody,
            style: theme.textTheme.bodyLarge?.copyWith(
              color: Colors.white.withValues(alpha: 0.92),
              height: 1.6,
            ),
          ),
          const SizedBox(height: 18),
          Row(
            children: [
              Expanded(
                child: FilledButton(
                  key: const ValueKey('guest-welcome-sign-in'),
                  onPressed:
                      onSignIn ??
                      () => startGuestAuth(context, AuthMode.signIn),
                  child: const Text('تسجيل دخول'),
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: OutlinedButton(
                  key: const ValueKey('guest-welcome-sign-up'),
                  onPressed:
                      onSignUp ??
                      () => startGuestAuth(context, AuthMode.signUp),
                  style: OutlinedButton.styleFrom(
                    foregroundColor: Colors.white,
                    side: const BorderSide(color: Colors.white70),
                  ),
                  child: const Text('إنشاء حساب'),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}
