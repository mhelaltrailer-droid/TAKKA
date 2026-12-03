import 'package:clerk_flutter/clerk_flutter.dart';
import 'package:flutter/material.dart';

import '../data/guest_auth_intent.dart';
import 'custom_auth_screen.dart';
import 'role_picker_screen.dart';

/// Guest taps «تسجيل دخول» or «إنشاء حساب»: pick a role first, then Clerk
/// sign-in (or sign-up). The pick is handed to the root through
/// [GuestAuthBridge]; the role is saved after auth by the existing flow.
Future<void> startGuestAuth(BuildContext context, AuthMode mode) async {
  final navigator = Navigator.of(context);
  final intent = await navigator.push<GuestAuthIntent>(
    MaterialPageRoute<GuestAuthIntent>(
      builder: (_) => RolePickerScreen(mode: mode),
    ),
  );
  if (intent == null || !navigator.mounted) return;

  GuestAuthBridge.intent.value = intent;
  await navigator.push<void>(
    MaterialPageRoute<void>(
      builder: (_) => CustomAuthScreen(initialMode: mode),
    ),
  );
  if (!navigator.mounted) return;

  // Signed in: drop any guest screens (e.g. a kitchen page) above the new home.
  var signedIn = false;
  try {
    signedIn = ClerkAuth.of(navigator.context, listen: false).user != null;
  } catch (_) {}
  if (signedIn) {
    navigator.popUntil((route) => route.isFirst);
  } else {
    GuestAuthBridge.reset();
  }
}
