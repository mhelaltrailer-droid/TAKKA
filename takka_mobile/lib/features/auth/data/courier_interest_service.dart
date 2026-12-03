import 'dart:convert';

import 'package:http/http.dart' as http;

import '../../../core/config/app_config.dart';
import '../../courier/data/courier_models.dart';

/// What a guest may know about courier signup without an account.
/// Comes from the public `GET /api/mobile/courier-policy`; both values are
/// edited by the admin at /dashboard/admin/sekka-policy.
class CourierPublicPolicy {
  const CourierPublicPolicy({
    required this.signupEnabled,
    required this.vehicleTypes,
  });

  /// Safe fallback when the server cannot be reached: signup is treated as
  /// closed (the «سِكّة جاية قريب» sheet) with the default vehicle types.
  static const closedFallback = CourierPublicPolicy(
    signupEnabled: false,
    vehicleTypes: defaultCourierVehicleTypes,
  );

  final bool signupEnabled;
  final List<String> vehicleTypes;

  factory CourierPublicPolicy.fromJson(Map<String, dynamic> json) {
    return CourierPublicPolicy(
      signupEnabled: json['courierSignupEnabled'] == true,
      vehicleTypes: courierVehicleTypesFromApi(json['enabledVehicleTypes']),
    );
  }
}

/// Fixed Arabic labels, same wording as the admin and the signup screen.
const courierVehicleLabels = <String, String>{
  'motorcycle': 'موتوسيكل',
  'bicycle': 'عجلة',
  'walking': 'مشي',
  'car': 'عربية',
};

String courierVehicleLabel(String id) => courierVehicleLabels[id] ?? id;

/// Raised with a ready Arabic message.
class CourierInterestException implements Exception {
  const CourierInterestException(this.message);

  final String message;

  @override
  String toString() => message;
}

const _genericFailure = 'مش قادرين نسجّلك دلوقتي. جرّب تاني.';
const _networkFailure = 'الاتصال مش شغال. تأكد من الإنترنت وجرّب تاني.';

class CourierInterestService {
  CourierInterestService({http.Client? client})
    : _http = client ?? http.Client();

  final http.Client _http;

  Uri _uri(String path) {
    final base = AppConfig.apiBaseUrl.endsWith('/')
        ? AppConfig.apiBaseUrl.substring(0, AppConfig.apiBaseUrl.length - 1)
        : AppConfig.apiBaseUrl;
    return Uri.parse('$base$path');
  }

  /// Never throws: any failure gives [CourierPublicPolicy.closedFallback].
  Future<CourierPublicPolicy> loadPolicy() async {
    try {
      final response = await _http
          .get(_uri('/api/mobile/courier-policy'))
          .timeout(const Duration(seconds: 12));
      if (response.statusCode < 200 || response.statusCode >= 300) {
        return CourierPublicPolicy.closedFallback;
      }
      final body = jsonDecode(response.body);
      if (body is! Map<String, dynamic>) {
        return CourierPublicPolicy.closedFallback;
      }
      return CourierPublicPolicy.fromJson(body);
    } catch (_) {
      return CourierPublicPolicy.closedFallback;
    }
  }

  /// Leaves a name and number to hear when courier signup opens. No account.
  /// Throws [CourierInterestException] with a message fit to show.
  Future<void> submit({
    required String name,
    required String phone,
    required String vehicleType,
  }) async {
    try {
      final response = await _http
          .post(
            _uri('/api/mobile/courier-interest'),
            headers: const {'Content-Type': 'application/json'},
            body: jsonEncode({
              'name': name,
              'phone': phone,
              'vehicleType': vehicleType,
            }),
          )
          .timeout(const Duration(seconds: 20));
      if (response.statusCode >= 200 && response.statusCode < 300) return;
      throw CourierInterestException(_serverMessage(response.body));
    } on CourierInterestException {
      rethrow;
    } catch (_) {
      throw const CourierInterestException(_networkFailure);
    }
  }

  String _serverMessage(String body) {
    try {
      final json = jsonDecode(body);
      if (json is Map && json['error'] is String) {
        final message = (json['error'] as String).trim();
        if (message.isNotEmpty) return message;
      }
    } catch (_) {}
    return _genericFailure;
  }
}
