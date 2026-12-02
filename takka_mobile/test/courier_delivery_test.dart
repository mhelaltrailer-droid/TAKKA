import 'package:flutter_test/flutter_test.dart';
import 'package:takka_mobile/features/cart/data/order_service.dart';
import 'package:takka_mobile/features/courier/data/courier_delivery.dart';

void main() {
  test('delivery code input keeps exactly 4 digits', () {
    expect(normalizeDeliveryCodeInput('0427'), '0427');
    expect(normalizeDeliveryCodeInput('٠٤٢٧'), '0427');
    expect(normalizeDeliveryCodeInput(' 04 27 '), '0427');
    expect(normalizeDeliveryCodeInput('427'), isNull);
    expect(normalizeDeliveryCodeInput('04a7'), isNull);
  });

  test('customer courier block parses code, name and phone', () {
    final delivery = CustomerCourierDelivery.fromJson({
      'status': 'PICKED_UP',
      'deliveryFee': '25.00',
      'deliveryCode': '0427',
      'courierName': 'مِنى',
      'courierPhone': '01012345678',
    })!;
    expect(delivery.stage, CourierJobStage.pickedUp);
    expect(delivery.deliveryFee, 25);
    expect(delivery.deliveryCode, '0427');
    expect(delivery.courierPhone, '01012345678');
    expect(CustomerCourierDelivery.fromJson(null), isNull);
  });

  test('order details carry the courier block when present', () {
    final order = CustomerOrderDetails.fromJson({
      'id': 'o1',
      'status': 'OUT_FOR_DELIVERY',
      'courierDelivery': {'status': 'ACCEPTED', 'deliveryFee': 20, 'courierPhone': null},
    });
    expect(order.courierDelivery?.stage, CourierJobStage.accepted);
    expect(order.courierDelivery?.courierPhone, isNull);
    expect(CustomerOrderDetails.fromJson({'id': 'o2'}).courierDelivery, isNull);
  });

  test('kitchen manual delivery steps are blocked while a courier job runs', () {
    expect(CourierJobStage.open.blocksKitchenDeliverySteps, isTrue);
    expect(CourierJobStage.pickedUp.blocksKitchenDeliverySteps, isTrue);
    expect(CourierJobStage.delivered.blocksKitchenDeliverySteps, isTrue);
    expect(CourierJobStage.cancelled.blocksKitchenDeliverySteps, isFalse);
    final summary = KitchenOrderSummary.fromJson({
      'id': 'o1',
      'courierJob': {
        'status': 'ACCEPTED',
        'courier': {'fullName': 'مِنى', 'phoneNumber': '01012345678'},
      },
    });
    expect(summary.courierJob?.stage, CourierJobStage.accepted);
    expect(summary.courierJob?.courierName, 'مِنى');
  });

  test('job board hides contact data the server did not send', () {
    final board = CourierJobBoard.fromJson({
      'enabled': true,
      'readiness': {'canReceiveOrders': true},
      'active': [],
      'open': [
        {
          'id': 'j1',
          'status': 'OPEN',
          'orderNumber': 'TK-1',
          'deliveryFee': '30',
          'kitchen': {'name': 'مطبخ', 'area': 'الحي الأول', 'phone': null},
          'dropoff': {'area': 'الحي التاني', 'phone': null},
        },
      ],
    });
    expect(board.open.single.kitchen.phone, isNull);
    expect(board.open.single.dropoff.area, 'الحي التاني');
    expect(board.open.single.deliveryFee, 30);
  });
}
