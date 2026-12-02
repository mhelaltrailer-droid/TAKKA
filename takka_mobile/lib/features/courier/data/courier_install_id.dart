import 'dart:math';

import 'package:shared_preferences/shared_preferences.dart';

const _installIdKey = 'takka.installId';

/// Random per-install id (no device identifiers). The server uses it only to
/// spot one phone creating many courier accounts.
Future<String> courierInstallId() async {
  final prefs = await SharedPreferences.getInstance();
  final existing = prefs.getString(_installIdKey);
  if (existing != null && RegExp(r'^[A-Za-z0-9_-]{8,64}$').hasMatch(existing)) {
    return existing;
  }
  final random = Random.secure();
  final id = List.generate(
    24,
    (_) => random.nextInt(16).toRadixString(16),
  ).join();
  await prefs.setString(_installIdKey, id);
  return id;
}
