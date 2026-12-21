import 'package:flutter_test/flutter_test.dart';
import 'package:takka_mobile/core/links/legal_links.dart';

void main() {
  test('LegalLinks resolve against the API base host', () {
    expect(LegalLinks.privacy.path, '/privacy');
    expect(LegalLinks.terms.path, '/terms');
    expect(LegalLinks.deleteAccount.path, '/delete-account');
    expect(LegalLinks.hub.path, '/legal');
    expect(LegalLinks.privacy.toString(), contains('/privacy'));
  });
}
