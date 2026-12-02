import 'dart:convert';

import 'package:http/http.dart' as http;

import '../../../core/config/app_config.dart';
import 'courier_models.dart';

/// Failure with a ready Arabic message (server `error`) and its machine `code`.
class CourierApiException implements Exception {
  CourierApiException(this.message, {this.code});

  final String message;
  final String? code;

  @override
  String toString() => message;
}

class CourierReferralCheck {
  const CourierReferralCheck({
    required this.valid,
    this.referrerFirstName,
    this.error,
  });

  final bool valid;
  final String? referrerFirstName;
  final String? error;
}

class CourierService {
  const CourierService();

  Uri _uri(String path) {
    final base = AppConfig.apiBaseUrl.endsWith('/')
        ? AppConfig.apiBaseUrl.substring(0, AppConfig.apiBaseUrl.length - 1)
        : AppConfig.apiBaseUrl;
    return Uri.parse('$base$path');
  }

  Map<String, String> _headers(String sessionToken, {bool json = false}) => {
        'Authorization': 'Bearer $sessionToken',
        if (json) 'Content-Type': 'application/json',
      };

  CourierApiException _failure(http.Response response) {
    try {
      final body = jsonDecode(response.body);
      if (body is Map && body['error'] != null) {
        return CourierApiException(
          body['error'].toString(),
          code: body['code']?.toString(),
        );
      }
    } catch (_) {}
    return CourierApiException('(حدث خطأ)');
  }

  bool _ok(http.Response response) =>
      response.statusCode >= 200 && response.statusCode < 300;

  Future<CourierMe> loadMe({required String sessionToken}) async {
    final response = await http
        .get(_uri('/api/courier/me'), headers: _headers(sessionToken))
        .timeout(const Duration(seconds: 25));
    if (!_ok(response)) throw _failure(response);
    return CourierMe.fromJson(jsonDecode(response.body) as Map<String, dynamic>);
  }

  Future<CourierReferralCheck> validateReferral({
    required String sessionToken,
    required String code,
  }) async {
    final response = await http
        .post(
          _uri('/api/courier/referral/validate'),
          headers: _headers(sessionToken, json: true),
          body: jsonEncode({'code': code}),
        )
        .timeout(const Duration(seconds: 25));
    if (!_ok(response)) throw _failure(response);
    final body = jsonDecode(response.body) as Map<String, dynamic>;
    return CourierReferralCheck(
      valid: body['valid'] == true,
      referrerFirstName: body['referrerFirstName']?.toString(),
      error: body['error']?.toString(),
    );
  }

  Future<void> register({
    required String sessionToken,
    required String fullName,
    required String phoneNumber,
    required String nationalId,
    required String vehicleType,
    required String installId,
    required String referralCode,
  }) async {
    final response = await http
        .post(
          _uri('/api/courier/register'),
          headers: _headers(sessionToken, json: true),
          body: jsonEncode({
            'fullName': fullName,
            'phoneNumber': phoneNumber,
            'nationalId': nationalId,
            'vehicleType': vehicleType,
            'installId': installId,
            'referralCode': referralCode,
          }),
        )
        .timeout(const Duration(seconds: 30));
    if (!_ok(response)) throw _failure(response);
  }

  /// Attach an image already uploaded with purpose `courierDocument`.
  Future<void> attachDocument({
    required String sessionToken,
    required CourierDocType type,
    required String fileUrl,
  }) async {
    final response = await http
        .post(
          _uri('/api/courier/documents'),
          headers: _headers(sessionToken, json: true),
          body: jsonEncode({
            'documentType': type.apiValue,
            'fileUrl': fileUrl,
          }),
        )
        .timeout(const Duration(seconds: 30));
    if (!_ok(response)) throw _failure(response);
  }
}
