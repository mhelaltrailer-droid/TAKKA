/// Text a courier shares with a friend. The courier taps send themselves in the
/// share sheet; the app never sends anything.
String buildCourierShareText({required String code, String? appLink}) {
  final link = (appLink ?? '').trim();
  final lines = <String>[
    'تعالى اشتغل مندوب توصيل معايا في سِكّة 🛵',
    'كود الترشيح بتاعي: $code',
    'نزّل تطبيق تكّة وسجّل من «حسابي» ثم «اشتغل مندوب»، واكتب الكود ده.',
    if (link.isNotEmpty) link,
  ];
  return lines.join('\n');
}

/// Client-side shape check for a referral code before asking the server.
/// Mirrors the server: optional `SK-` prefix, case-insensitive, 6 characters
/// from A-Z/2-9 without I, O, 0, 1.
String? normalizeReferralCodeInput(String input) {
  final cleaned = input
      .replaceAll(RegExp(r'[\s\u200e\u200f\u202a-\u202e]'), '')
      .toUpperCase();
  if (cleaned.isEmpty) return null;
  var body = cleaned;
  if (body.startsWith('SK-')) {
    body = body.substring(3);
  } else if (body.startsWith('SK')) {
    body = body.substring(2).replaceFirst(RegExp(r'^-'), '');
  }
  if (!RegExp(r'^[A-HJ-NP-Z2-9]{6}$').hasMatch(body)) return null;
  return 'SK-$body';
}

/// 14 digits, starts with 2 or 3 (Arabic-Indic digits accepted), like the server.
String? normalizeNationalIdInput(String input) {
  final buffer = StringBuffer();
  for (final code in input.runes) {
    if (code >= 0x0660 && code <= 0x0669) {
      buffer.writeCharCode(0x30 + code - 0x0660);
    } else if (code >= 0x06F0 && code <= 0x06F9) {
      buffer.writeCharCode(0x30 + code - 0x06F0);
    } else {
      buffer.writeCharCode(code);
    }
  }
  final digits = buffer.toString().replaceAll(RegExp(r'[\s\-]'), '');
  if (!RegExp(r'^[23][0-9]{13}$').hasMatch(digits)) return null;
  final month = int.parse(digits.substring(3, 5));
  final day = int.parse(digits.substring(5, 7));
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  return digits;
}
