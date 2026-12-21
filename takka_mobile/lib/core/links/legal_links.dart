import '../config/app_config.dart';

/// Public Legal Center pages on the Takka web app (Google Play / in-app links).
class LegalLinks {
  const LegalLinks._();

  static const privacyPath = '/privacy';
  static const termsPath = '/terms';
  static const deleteAccountPath = '/delete-account';
  static const hubPath = '/legal';

  /// Resolves against [AppConfig.apiBaseUrl] (same host as the Render app).
  static Uri page(String path) {
    final base = AppConfig.apiBaseUrl.trim();
    final root = base.endsWith('/')
        ? base.substring(0, base.length - 1)
        : base;
    final normalized = path.startsWith('/') ? path : '/$path';
    return Uri.parse('$root$normalized');
  }

  static Uri get privacy => page(privacyPath);
  static Uri get terms => page(termsPath);
  static Uri get deleteAccount => page(deleteAccountPath);
  static Uri get hub => page(hubPath);
}
