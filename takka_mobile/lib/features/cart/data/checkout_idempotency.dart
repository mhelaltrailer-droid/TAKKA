import 'dart:math';

import 'cart_store.dart';

/// Builds the text that identifies "this exact checkout" (kitchen, delivery,
/// address, notes and every cart line). Two submits with the same fingerprint
/// are the same order attempt; any change makes it a different one.
String checkoutFingerprint({
  required String kitchenId,
  required String deliveryType,
  String? customerAddressId,
  String? customerNotes,
  String? customerContactPhone,
  double? deliveryLatitude,
  double? deliveryLongitude,
  required List<CartItem> items,
}) {
  final lines = items
      .map(
        (item) =>
            '${item.menuItemId}:${item.menuItemSizeId ?? ''}:${item.quantity}:${(item.customerNote ?? '').trim()}',
      )
      .toList()
    ..sort();
  return [
    kitchenId,
    deliveryType,
    customerAddressId ?? '',
    (customerNotes ?? '').trim(),
    (customerContactPhone ?? '').trim(),
    deliveryLatitude?.toStringAsFixed(5) ?? '',
    deliveryLongitude?.toStringAsFixed(5) ?? '',
    ...lines,
  ].join('|');
}

/// Keeps ONE Idempotency-Key per checkout attempt.
///
/// A retry after a timeout or a double tap reuses the key, so the server
/// replays the same order instead of creating a second one. Changing the cart
/// (a different fingerprint) or a successful order starts a fresh key.
class CheckoutIdempotency {
  CheckoutIdempotency({String Function()? generator})
      : _generator = generator ?? _randomKey;

  final String Function() _generator;
  String? _fingerprint;
  String? _key;

  String keyFor(String fingerprint) {
    if (_key == null || _fingerprint != fingerprint) {
      _fingerprint = fingerprint;
      _key = _generator();
    }
    return _key!;
  }

  /// Call after the order was created: the next checkout is a new order.
  void complete() {
    _fingerprint = null;
    _key = null;
  }

  static String _randomKey() {
    final random = Random.secure();
    final bytes = List<int>.generate(16, (_) => random.nextInt(256));
    final hex = bytes.map((b) => b.toRadixString(16).padLeft(2, '0')).join();
    return 'takka-$hex';
  }
}
