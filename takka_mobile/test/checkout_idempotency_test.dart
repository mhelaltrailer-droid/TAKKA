import 'package:flutter_test/flutter_test.dart';
import 'package:takka_mobile/features/cart/data/cart_store.dart';
import 'package:takka_mobile/features/cart/data/checkout_idempotency.dart';

CartItem _item(String id, int qty, {String? note}) => CartItem(
      id: 'line-$id',
      menuItemId: id,
      menuItemName: 'طبق',
      menuItemSizeId: null,
      sizeName: null,
      unitPrice: 50,
      depositAmount: 10,
      quantity: qty,
      customerNote: note,
    );

String _fp(List<CartItem> items, {String notes = ''}) => checkoutFingerprint(
      kitchenId: 'k1',
      deliveryType: 'pickup',
      customerNotes: notes,
      items: items,
    );

void main() {
  test('same checkout attempt reuses one key until it succeeds', () {
    var n = 0;
    final idem = CheckoutIdempotency(generator: () => 'key-${n++}');
    final fp = _fp([_item('a', 2)]);
    expect(idem.keyFor(fp), 'key-0');
    expect(idem.keyFor(fp), 'key-0'); // retry / double tap
    idem.complete();
    expect(idem.keyFor(fp), 'key-1'); // next order is a new one
  });

  test('changing the cart starts a new key', () {
    var n = 0;
    final idem = CheckoutIdempotency(generator: () => 'key-${n++}');
    expect(idem.keyFor(_fp([_item('a', 1)])), 'key-0');
    expect(idem.keyFor(_fp([_item('a', 2)])), 'key-1');
    expect(idem.keyFor(_fp([_item('a', 2)], notes: 'من غير بصل')), 'key-2');
  });

  test('fingerprint ignores line order', () {
    expect(
      _fp([_item('a', 1), _item('b', 2)]),
      _fp([_item('b', 2), _item('a', 1)]),
    );
  });

  test('default generator makes long unique keys under the 128 limit', () {
    final idem = CheckoutIdempotency();
    final a = idem.keyFor('x');
    idem.complete();
    final b = idem.keyFor('x');
    expect(a, isNot(b));
    expect(a.length, lessThanOrEqualTo(128));
    expect(a, startsWith('takka-'));
  });
}
