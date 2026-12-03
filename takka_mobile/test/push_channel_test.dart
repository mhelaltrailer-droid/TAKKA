import 'package:flutter_local_notifications/flutter_local_notifications.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:takka_mobile/core/push/push_notification_service.dart';

void main() {
  test('kitchen new-order channel is loud and matches the server ids', () {
    // Must match TAKKA_KITCHEN_ORDERS_CHANNEL_ID / _SOUND in admin push-message.ts.
    expect(takkaKitchenOrdersChannelId, 'takka_kitchen_orders');
    expect(takkaKitchenOrdersSound, 'new_order');
    expect(takkaKitchenOrdersChannel.importance, Importance.max);
    expect(
      takkaKitchenOrdersChannel.audioAttributesUsage,
      AudioAttributesUsage.alarm,
    );
    expect(
      takkaKitchenOrdersChannel.sound,
      isA<RawResourceAndroidNotificationSound>(),
    );
    expect(takkaPushChannelId, 'takka_alerts');
  });
}
