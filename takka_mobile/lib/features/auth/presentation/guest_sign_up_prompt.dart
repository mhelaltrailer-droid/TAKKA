import 'package:flutter/material.dart';

import 'custom_auth_screen.dart';
import 'guest_auth_flow.dart';

/// Guest gate when a guest tries to order or do anything that needs an
/// account: the same two buttons as the home welcome card, each of which opens
/// «هتستخدم تكّة إزاي؟» first.
Future<void> showGuestSignUpPrompt(BuildContext context) {
  return showDialog<void>(
    context: context,
    builder: (dialogContext) {
      void start(AuthMode mode) {
        Navigator.of(dialogContext).pop();
        startGuestAuth(context, mode);
      }

      return AlertDialog(
        title: const Text('قم بالتسجيل أولا'),
        content: const Text(
          'التصفح متاح للزائر. لإكمال هذه الخطوة سجّل دخول أو اعمل حساب.',
          style: TextStyle(height: 1.55),
        ),
        actions: [
          Row(
            children: [
              Expanded(
                child: FilledButton(
                  key: const ValueKey('guest-prompt-sign-in'),
                  onPressed: () => start(AuthMode.signIn),
                  child: const Text('تسجيل دخول'),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: OutlinedButton(
                  key: const ValueKey('guest-prompt-sign-up'),
                  onPressed: () => start(AuthMode.signUp),
                  child: const Text('إنشاء حساب'),
                ),
              ),
            ],
          ),
          Align(
            alignment: AlignmentDirectional.center,
            child: TextButton(
              onPressed: () => Navigator.of(dialogContext).pop(),
              child: const Text('إغلاق'),
            ),
          ),
        ],
      );
    },
  );
}
