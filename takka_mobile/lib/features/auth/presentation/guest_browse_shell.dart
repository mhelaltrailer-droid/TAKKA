import 'package:flutter/material.dart';

import '../../home/presentation/customer_home_screen.dart';

/// Browse-only shell for guests (no Clerk session). It is the first screen
/// after install: no questions, straight into the customer UI.
class GuestBrowseShell extends StatelessWidget {
  const GuestBrowseShell({super.key});

  @override
  Widget build(BuildContext context) {
    return CustomerHomeScreen(
      displayName: 'زائر',
      isGuest: true,
      onSignOut: () {},
      onSwitchRole: () {},
      embeddedInShell: false,
    );
  }
}
