import '../config/app_config.dart';

enum PushAudience { kitchen, customer, courier }

enum PushRoute {
  kitchenOrders,
  kitchenHome,
  orderTracking,
  courierJobs,
  notifications,
}

class PushTarget {
  const PushTarget({
    required this.audience,
    required this.route,
    this.orderId,
    this.title = '',
    this.body = '',
  });

  final PushAudience audience;
  final PushRoute route;
  final String? orderId;
  final String title;
  final String body;

  static PushTarget? tryParse(Map<String, dynamic> data) {
    final audience = switch (data['audience']?.toString()) {
      'kitchen' => PushAudience.kitchen,
      'customer' => PushAudience.customer,
      'courier' => PushAudience.courier,
      _ => null,
    };
    final route = switch (data['route']?.toString()) {
      'kitchen_orders' => PushRoute.kitchenOrders,
      'kitchen_home' => PushRoute.kitchenHome,
      'order_tracking' => PushRoute.orderTracking,
      'courier_jobs' => PushRoute.courierJobs,
      'notifications' => PushRoute.notifications,
      _ => null,
    };
    if (audience == null || route == null) {
      return null;
    }
    // When courier is compile-gated off, drop courier pushes instead of
    // routing into screens that should stay unreachable.
    if (!AppConfig.courierEnabled &&
        (audience == PushAudience.courier ||
            route == PushRoute.courierJobs)) {
      return null;
    }
    final orderId = data['orderId']?.toString();
    return PushTarget(
      audience: audience,
      route: route,
      orderId: orderId == null || orderId.isEmpty ? null : orderId,
      title: data['title']?.toString() ?? '',
      body: data['body']?.toString() ?? '',
    );
  }
}
