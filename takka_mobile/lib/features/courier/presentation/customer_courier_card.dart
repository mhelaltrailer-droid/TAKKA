import 'package:flutter/material.dart';

import '../../../core/theme/app_theme.dart';
import '../data/courier_delivery.dart';
import 'courier_call_buttons.dart';

/// Customer's order page: «سِكّة» courier status, the 4-digit delivery code to
/// give the courier, and the courier's name/phone while they hold the order.
class CustomerCourierCard extends StatelessWidget {
  const CustomerCourierCard({super.key, required this.delivery});

  final CustomerCourierDelivery delivery;

  @override
  Widget build(BuildContext context) {
    final code = delivery.deliveryCode;
    return Card(
      color: const Color(0xFFFFF8F1),
      child: Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Row(
              children: [
                const Icon(Icons.delivery_dining_rounded, color: TakkaColors.primary),
                const SizedBox(width: 8),
                Expanded(
                  child: Text(
                    'توصيل سِكّة · ${delivery.stage.customerLabel}',
                    style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800),
                  ),
                ),
              ],
            ),
            if (code != null) ...[
              const SizedBox(height: 14),
              const Text('كود الاستلام', textAlign: TextAlign.center),
              const SizedBox(height: 4),
              SelectableText(
                code,
                textAlign: TextAlign.center,
                textDirection: TextDirection.ltr,
                style: const TextStyle(
                  fontSize: 36,
                  fontWeight: FontWeight.w900,
                  letterSpacing: 10,
                ),
              ),
              const Text(
                'ادّي الكود للمندوب بس لما تستلم أكلك. ما تقولهوش لحد في التليفون.',
                textAlign: TextAlign.center,
                style: TextStyle(color: TakkaColors.muted, height: 1.5),
              ),
            ],
            if (delivery.courierName != null) ...[
              const SizedBox(height: 14),
              Text(
                'المندوب: ${delivery.courierName}',
                style: const TextStyle(fontWeight: FontWeight.w700),
              ),
            ],
            if (delivery.courierPhone != null) ...[
              const SizedBox(height: 4),
              Text(
                delivery.courierPhone!,
                textDirection: TextDirection.ltr,
                textAlign: TextAlign.start,
                style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w800),
              ),
              const SizedBox(height: 10),
              CallAndMapButtons(
                phone: delivery.courierPhone,
                callLabel: 'كلّم المندوب',
              ),
            ],
            if (delivery.stage.isActive) ...[
              const SizedBox(height: 12),
              Text(
                'حساب الأكل وصل للمطبخ. هتدفع للمندوب رسوم التوصيل بس: ${delivery.deliveryFee.toStringAsFixed(0)} ج.',
                style: const TextStyle(height: 1.5),
              ),
            ],
          ],
        ),
      ),
    );
  }
}
