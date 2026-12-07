import 'package:flutter/material.dart';

/// Payment rows shown on the cart review screen, just before «إرسال الطلب».
class CheckoutPaymentBreakdown extends StatelessWidget {
  const CheckoutPaymentBreakdown({
    super.key,
    required this.depositAmount,
    required this.remainingAmount,
    required this.isDelivery,
  });

  /// Quote `deposit` total (sum of kitchen-set dish deposits).
  final double depositAmount;

  /// Quote `subtotal` minus `deposit`.
  final double remainingAmount;

  /// When true, show the delivery-fee row and the transfer-when-ready note.
  final bool isDelivery;

  static const pickupRemainingNote = 'تدفعه للمطبخ وإنت بتستلم، كاش أو تحويل';
  static const deliveryRemainingNote = 'بيتحوّل للمطبخ لما الأوردر يجهز';
  static const deliveryFeePending = 'بيتحدد بعد ما المطبخ يقبل الطلب';

  static String formatPounds(double amount) {
    return amount == amount.roundToDouble()
        ? amount.toStringAsFixed(0)
        : amount.toStringAsFixed(2).replaceFirst(RegExp(r'0+$'), '');
  }

  static double remainingFrom({
    required double subtotal,
    required double deposit,
  }) {
    final value = subtotal - deposit;
    return value < 0 ? 0 : value;
  }

  @override
  Widget build(BuildContext context) {
    final remainingNote = isDelivery
        ? deliveryRemainingNote
        : pickupRemainingNote;

    return Container(
      key: const Key('checkout_payment_breakdown'),
      width: double.infinity,
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: const Color(0xFFFFFBEB),
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: const Color(0xFFFDE68A)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text(
            'قبل إرسال الطلب',
            style: TextStyle(height: 1.45, fontWeight: FontWeight.w600),
          ),
          const SizedBox(height: 10),
          _BreakdownRow(
            key: const Key('checkout_deposit_row'),
            label: 'عربون دلوقتي',
            value: '${formatPounds(depositAmount)} جنيه',
          ),
          if (isDelivery)
            const _BreakdownRow(
              key: Key('checkout_delivery_row'),
              label: 'التوصيل',
              value: deliveryFeePending,
            ),
          _BreakdownRow(
            key: const Key('checkout_remaining_row'),
            label: 'الباقي',
            value: '${formatPounds(remainingAmount)} جنيه',
          ),
          Text(
            remainingNote,
            key: const Key('checkout_remaining_note'),
            style: TextStyle(
              color: Colors.grey.shade700,
              fontSize: 12,
              height: 1.45,
            ),
          ),
        ],
      ),
    );
  }
}

class _BreakdownRow extends StatelessWidget {
  const _BreakdownRow({super.key, required this.label, required this.value});

  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 8),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(label),
          const SizedBox(width: 12),
          Expanded(
            child: Text(
              value,
              textAlign: TextAlign.end,
              style: const TextStyle(fontWeight: FontWeight.w700),
            ),
          ),
        ],
      ),
    );
  }
}
