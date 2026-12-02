import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../../../core/links/external_link.dart';
import '../../../core/theme/app_theme.dart';
import '../../cart/data/order_service.dart';

/// Shown after the kitchen accepts: exactly how much to send and where.
/// The amount is the order's own deposit (set by the kitchen); nothing here
/// computes or changes it.
class DepositPaymentCard extends StatelessWidget {
  const DepositPaymentCard({
    super.key,
    required this.depositAmount,
    required this.payment,
    required this.kitchenName,
  });

  final double depositAmount;
  final DepositPaymentInfo? payment;
  final String kitchenName;

  @override
  Widget build(BuildContext context) {
    final info = payment;
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text(
              'حوّل العربون',
              style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800),
            ),
            const SizedBox(height: 10),
            if (depositAmount > 0)
              Container(
                width: double.infinity,
                padding: const EdgeInsets.symmetric(
                  horizontal: 14,
                  vertical: 12,
                ),
                decoration: BoxDecoration(
                  color: TakkaColors.primary.withValues(alpha: 0.08),
                  borderRadius: BorderRadius.circular(14),
                ),
                child: Row(
                  children: [
                    Expanded(
                      child: Text(
                        'المبلغ المطلوب: ${formatDepositAmount(depositAmount)} ج.م',
                        style: const TextStyle(
                          fontSize: 16,
                          fontWeight: FontWeight.w800,
                        ),
                      ),
                    ),
                    IconButton(
                      tooltip: 'نسخ المبلغ',
                      onPressed: () => _copy(
                        context,
                        formatDepositAmount(depositAmount),
                        'اتنسخ المبلغ.',
                      ),
                      icon: const Icon(Icons.copy_rounded),
                    ),
                  ],
                ),
              ),
            const SizedBox(height: 12),
            if (info == null)
              Text(
                'المطبخ لسه مضافش بيانات InstaPay. كلّم $kitchenName من الشات أو الهاتف يبعتلك طريقة التحويل.',
                style: const TextStyle(height: 1.6),
              )
            else ...[
              if (info.accountName != null)
                Text('اسم الحساب: ${info.accountName}'),
              if (info.instapayHandle != null)
                _CopyRow(
                  label: 'عنوان InstaPay',
                  value: info.instapayHandle!,
                  onCopy: () => _copy(
                    context,
                    info.instapayHandle!,
                    'اتنسخ عنوان InstaPay.',
                  ),
                ),
              if (info.instapayLink != null) ...[
                _CopyRow(
                  label: 'رابط الدفع',
                  value: info.instapayLink!,
                  onCopy: () => _copy(
                    context,
                    info.instapayLink!,
                    'اتنسخ رابط الدفع.',
                  ),
                ),
                const SizedBox(height: 8),
                OutlinedButton.icon(
                  onPressed: () {
                    final uri = Uri.tryParse(info.instapayLink!);
                    if (uri == null) return;
                    openExternalLink(context, uri);
                  },
                  icon: const Icon(Icons.open_in_new_rounded),
                  label: const Text('افتح رابط InstaPay'),
                ),
              ],
            ],
            const SizedBox(height: 10),
            const Text(
              'بعد التحويل ارفع صورة الإيصال تحت عشان المطبخ يبدأ التحضير.',
              style: TextStyle(fontSize: 12.5, height: 1.6),
            ),
          ],
        ),
      ),
    );
  }

  static Future<void> _copy(
    BuildContext context,
    String text,
    String message,
  ) async {
    await Clipboard.setData(ClipboardData(text: text));
    if (!context.mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(content: Text(message)),
    );
  }
}

class _CopyRow extends StatelessWidget {
  const _CopyRow({
    required this.label,
    required this.value,
    required this.onCopy,
  });

  final String label;
  final String value;
  final VoidCallback onCopy;

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(label, style: const TextStyle(fontSize: 12.5)),
              SelectableText(
                value,
                textDirection: TextDirection.ltr,
                style: const TextStyle(fontWeight: FontWeight.w700),
              ),
            ],
          ),
        ),
        IconButton(
          tooltip: 'نسخ',
          onPressed: onCopy,
          icon: const Icon(Icons.copy_rounded),
        ),
      ],
    );
  }
}

/// 150 -> "150", 150.5 -> "150.5".
String formatDepositAmount(double amount) {
  return amount == amount.roundToDouble()
      ? amount.toStringAsFixed(0)
      : amount.toStringAsFixed(2).replaceFirst(RegExp(r'0+$'), '');
}
