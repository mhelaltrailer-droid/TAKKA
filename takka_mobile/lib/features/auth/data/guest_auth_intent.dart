import 'package:flutter/foundation.dart';

import 'app_role.dart';

/// What a guest picked on «هتستخدم تكّة إزاي؟» before signing in or up.
class GuestAuthIntent {
  const GuestAuthIntent({
    required this.role,
    this.openCourierAfterAuth = false,
  });

  /// Role saved after auth (`/api/mobile/role`). A courier is a customer
  /// account that then opens the courier signup.
  final AppRole role;

  /// When true the courier hub opens once the person is signed in.
  final bool openCourierAfterAuth;
}

/// Hands the guest's pick from the pushed screens to the root widget that
/// owns the auth state (pushed routes sit above it in the tree).
class GuestAuthBridge {
  GuestAuthBridge._();

  static final ValueNotifier<GuestAuthIntent?> intent =
      ValueNotifier<GuestAuthIntent?>(null);

  static void reset() => intent.value = null;
}
