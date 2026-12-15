class AppConfig {
  static const clerkPublishableKey =
      String.fromEnvironment('CLERK_PUBLISHABLE_KEY');

  static const apiBaseUrl = String.fromEnvironment(
    'TAKKA_API_BASE_URL',
    defaultValue: 'http://10.0.2.2:3000',
  );

  static const pusherKey = String.fromEnvironment('PUSHER_KEY');
  static const pusherCluster = String.fromEnvironment(
    'PUSHER_CLUSTER',
    defaultValue: 'eu',
  );

  /// Courier / «سِكّة» role and delivery jobs.
  ///
  /// Defaults to `true` so existing sideload APK builds keep current behavior.
  /// Play / AAB builds must pass `--dart-define=TAKKA_COURIER_ENABLED=false`
  /// (see `scripts/build_release_aab.ps1` and `docs/release-apk.md`).
  /// When false, courier UI, routes, and push targets are compile-gated; code
  /// stays in the tree for a later update that re-enables the flag.
  static const courierEnabled = bool.fromEnvironment(
    'TAKKA_COURIER_ENABLED',
    defaultValue: true,
  );

  static bool get hasClerkKey => clerkPublishableKey.isNotEmpty;
  static bool get hasPusher => pusherKey.isNotEmpty;
}
