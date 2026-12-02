import 'dart:convert';

import 'package:http/http.dart' as http;

import '../../../core/config/app_config.dart';
import 'courier_service.dart';

/// «سِكّة» delivery flow for Takka orders (server: /api/courier/jobs*,
/// /api/kitchen/orders/:id/courier). The courier collects only the delivery fee
/// and closes the order with the customer's 4-digit code.

enum CourierJobStage { open, accepted, pickedUp, delivered, cancelled }

CourierJobStage courierJobStageFromApi(String? value) {
  switch (value) {
    case 'ACCEPTED':
      return CourierJobStage.accepted;
    case 'PICKED_UP':
      return CourierJobStage.pickedUp;
    case 'DELIVERED':
      return CourierJobStage.delivered;
    case 'CANCELLED':
      return CourierJobStage.cancelled;
    default:
      return CourierJobStage.open;
  }
}

extension CourierJobStageX on CourierJobStage {
  bool get isActive =>
      this == CourierJobStage.open ||
      this == CourierJobStage.accepted ||
      this == CourierJobStage.pickedUp;

  /// Kitchen must not move the order to "out for delivery" / "delivered" by hand.
  bool get blocksKitchenDeliverySteps =>
      isActive || this == CourierJobStage.delivered;

  String get customerLabel {
    switch (this) {
      case CourierJobStage.open:
        return 'بندوّر لك على مندوب سِكّة';
      case CourierJobStage.accepted:
        return 'المندوب في الطريق للمطبخ';
      case CourierJobStage.pickedUp:
        return 'المندوب استلم أكلك وفي الطريق ليك';
      case CourierJobStage.delivered:
        return 'اتسلّم';
      case CourierJobStage.cancelled:
        return 'اتلغى';
    }
  }

  String get courierLabel {
    switch (this) {
      case CourierJobStage.open:
        return 'مستني مندوب';
      case CourierJobStage.accepted:
        return 'روح للمطبخ واستلم الأوردر';
      case CourierJobStage.pickedUp:
        return 'في الطريق للعميل';
      case CourierJobStage.delivered:
        return 'اتسلّم';
      case CourierJobStage.cancelled:
        return 'اتلغى';
    }
  }

  String get kitchenLabel {
    switch (this) {
      case CourierJobStage.open:
        return 'مستني مندوب سِكّة يقبل';
      case CourierJobStage.accepted:
        return 'المندوب جاي يستلم';
      case CourierJobStage.pickedUp:
        return 'المندوب استلم الأوردر';
      case CourierJobStage.delivered:
        return 'المندوب سلّم العميل';
      case CourierJobStage.cancelled:
        return 'طلب المندوب اتلغى';
    }
  }
}

double _money(Object? value) => double.tryParse(value?.toString() ?? '') ?? 0;

String? _text(Object? value) {
  final text = value?.toString().trim() ?? '';
  return text.isEmpty ? null : text;
}

/// Courier block on the customer's order page.
class CustomerCourierDelivery {
  const CustomerCourierDelivery({
    required this.stage,
    required this.deliveryFee,
    this.deliveryCode,
    this.courierName,
    this.courierPhone,
  });

  static CustomerCourierDelivery? fromJson(Object? json) {
    if (json is! Map) return null;
    return CustomerCourierDelivery(
      stage: courierJobStageFromApi(json['status']?.toString()),
      deliveryFee: _money(json['deliveryFee']),
      deliveryCode: _text(json['deliveryCode']),
      courierName: _text(json['courierName']),
      courierPhone: _text(json['courierPhone']),
    );
  }

  final CourierJobStage stage;
  final double deliveryFee;
  final String? deliveryCode;
  final String? courierName;

  /// Only while the courier holds the order; the server hides it afterwards.
  final String? courierPhone;
}

/// Courier state on the kitchen's order card (never includes the code).
class KitchenCourierJobInfo {
  const KitchenCourierJobInfo({
    required this.stage,
    this.courierName,
    this.courierPhone,
  });

  static KitchenCourierJobInfo? fromJson(Object? json) {
    if (json is! Map) return null;
    final courier = json['courier'];
    return KitchenCourierJobInfo(
      stage: courierJobStageFromApi(json['status']?.toString()),
      courierName: courier is Map ? _text(courier['fullName']) : null,
      courierPhone: courier is Map ? _text(courier['phoneNumber']) : null,
    );
  }

  final CourierJobStage stage;
  final String? courierName;
  final String? courierPhone;
}

class CourierJobPlace {
  const CourierJobPlace({
    this.name,
    this.area,
    this.address,
    this.landmark,
    this.phone,
    this.latitude,
    this.longitude,
  });

  factory CourierJobPlace.fromJson(Object? json, {String nameKey = 'name'}) {
    if (json is! Map) return const CourierJobPlace();
    return CourierJobPlace(
      name: _text(json[nameKey]),
      area: _text(json['area']),
      address: _text(json['address']),
      landmark: _text(json['landmark']),
      phone: _text(json['phone']),
      latitude: (json['latitude'] as num?)?.toDouble(),
      longitude: (json['longitude'] as num?)?.toDouble(),
    );
  }

  final String? name;
  final String? area;
  final String? address;
  final String? landmark;
  final String? phone;
  final double? latitude;
  final double? longitude;

  bool get hasPin => latitude != null && longitude != null;
}

/// A job as the courier sees it. Contact details appear only after accepting.
class CourierJob {
  const CourierJob({
    required this.id,
    required this.stage,
    required this.orderNumber,
    required this.deliveryFee,
    required this.kitchen,
    required this.dropoff,
    this.codeLockedUntil,
  });

  factory CourierJob.fromJson(Map<String, dynamic> json) {
    return CourierJob(
      id: json['id']?.toString() ?? '',
      stage: courierJobStageFromApi(json['status']?.toString()),
      orderNumber: json['orderNumber']?.toString() ?? '',
      deliveryFee: _money(json['deliveryFee']),
      kitchen: CourierJobPlace.fromJson(json['kitchen']),
      dropoff: CourierJobPlace.fromJson(json['dropoff'], nameKey: 'customerName'),
      codeLockedUntil: DateTime.tryParse(json['codeLockedUntil']?.toString() ?? ''),
    );
  }

  final String id;
  final CourierJobStage stage;
  final String orderNumber;
  final double deliveryFee;
  final CourierJobPlace kitchen;
  final CourierJobPlace dropoff;
  final DateTime? codeLockedUntil;
}

class CourierJobBoard {
  const CourierJobBoard({
    required this.enabled,
    required this.canReceiveOrders,
    required this.active,
    required this.open,
    this.blockedReason,
  });

  factory CourierJobBoard.fromJson(Map<String, dynamic> json) {
    final readiness = json['readiness'];
    List<CourierJob> jobs(Object? raw) => raw is List
        ? [
            for (final item in raw)
              if (item is Map<String, dynamic>) CourierJob.fromJson(item),
          ]
        : const [];
    return CourierJobBoard(
      enabled: json['enabled'] == true,
      canReceiveOrders:
          readiness is Map && readiness['canReceiveOrders'] == true,
      blockedReason: readiness is Map ? _text(readiness['blockedReason']) : null,
      active: jobs(json['active']),
      open: jobs(json['open']),
    );
  }

  final bool enabled;
  final bool canReceiveOrders;
  final String? blockedReason;
  final List<CourierJob> active;
  final List<CourierJob> open;
}

/// Keeps only the 4 digits (Arabic-Indic digits accepted), or null.
String? normalizeDeliveryCodeInput(String input) {
  final buffer = StringBuffer();
  for (final code in input.runes) {
    if (code >= 0x0660 && code <= 0x0669) {
      buffer.writeCharCode(0x30 + code - 0x0660);
    } else if (code >= 0x06F0 && code <= 0x06F9) {
      buffer.writeCharCode(0x30 + code - 0x06F0);
    } else if (code >= 0x30 && code <= 0x39) {
      buffer.writeCharCode(code);
    } else if (code == 0x20) {
      continue;
    } else {
      return null;
    }
  }
  final digits = buffer.toString();
  return RegExp(r'^[0-9]{4}$').hasMatch(digits) ? digits : null;
}

class CourierDeliveryService {
  const CourierDeliveryService();

  Uri _uri(String path) {
    final base = AppConfig.apiBaseUrl.endsWith('/')
        ? AppConfig.apiBaseUrl.substring(0, AppConfig.apiBaseUrl.length - 1)
        : AppConfig.apiBaseUrl;
    return Uri.parse('$base$path');
  }

  Map<String, String> _headers(String token, {bool json = false}) => {
        'Authorization': 'Bearer $token',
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

  Future<Map<String, dynamic>> _send(Future<http.Response> request) async {
    final response = await request.timeout(const Duration(seconds: 30));
    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw _failure(response);
    }
    final body = jsonDecode(response.body);
    return body is Map<String, dynamic> ? body : const {};
  }

  Future<CourierJobBoard> loadBoard({required String sessionToken}) async {
    final body = await _send(
      http.get(_uri('/api/courier/jobs'), headers: _headers(sessionToken)),
    );
    return CourierJobBoard.fromJson(body);
  }

  Future<CourierJob> loadJob({
    required String sessionToken,
    required String jobId,
  }) async {
    final body = await _send(
      http.get(_uri('/api/courier/jobs/$jobId'), headers: _headers(sessionToken)),
    );
    return CourierJob.fromJson(body['job'] as Map<String, dynamic>);
  }

  Future<void> _jobAction(String token, String jobId, String action,
      [Map<String, dynamic>? payload]) async {
    await _send(
      http.post(
        _uri('/api/courier/jobs/$jobId/$action'),
        headers: _headers(token, json: true),
        body: jsonEncode(payload ?? const {}),
      ),
    );
  }

  Future<void> accept({required String sessionToken, required String jobId}) =>
      _jobAction(sessionToken, jobId, 'accept');

  Future<void> pickUp({required String sessionToken, required String jobId}) =>
      _jobAction(sessionToken, jobId, 'pickup');

  Future<void> deliver({
    required String sessionToken,
    required String jobId,
    required String code,
  }) =>
      _jobAction(sessionToken, jobId, 'deliver', {'code': code});

  /// Kitchen: "the full order amount reached me" + request a courier.
  Future<void> requestCourier({
    required String sessionToken,
    required String orderId,
  }) async {
    await _send(
      http.post(
        _uri('/api/kitchen/orders/$orderId/courier'),
        headers: _headers(sessionToken, json: true),
        body: jsonEncode({'confirmFullPayment': true}),
      ),
    );
  }

  Future<void> cancelCourierRequest({
    required String sessionToken,
    required String orderId,
  }) async {
    await _send(
      http.delete(
        _uri('/api/kitchen/orders/$orderId/courier'),
        headers: _headers(sessionToken),
      ),
    );
  }
}
