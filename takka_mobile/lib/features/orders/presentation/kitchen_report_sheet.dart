import 'package:flutter/material.dart';

import '../../../core/auth/session_token.dart';
import '../../../core/config/app_config.dart';
import '../../../core/links/external_link.dart';
import '../../../core/support/support_whatsapp.dart';
import '../../../core/ui/friendly_error.dart';
import '../../cart/data/order_service.dart';

/// Report types a kitchen can raise. The first value is what the server
/// stores (`OrderIssueType`), the second is what the kitchen reads.
List<(String, String)> get kitchenReportOptions => [
  ('KITCHEN_SAFETY', 'مشكلة في سلامة الأكل أو المكونات'),
  ('KITCHEN_SUSPECT_ORDER', 'طلب مشكوك فيه أو عميل مش جاد'),
  (
    'KITCHEN_DELAY',
    AppConfig.courierEnabled
        ? 'تأخير من العميل أو المندوب'
        : 'تأخير من العميل',
  ),
  ('KITCHEN_OTHER', 'حاجة تانية'),
];

/// «بلّغ تكّة»: logs the report on the server (same table and rate limit as
/// customer complaints), then opens WhatsApp with a ready message. Nothing is
/// sent until the kitchen taps send in WhatsApp.
Future<void> openKitchenReportSheet(
  BuildContext context, {
  required String orderId,
  required String orderNumber,
}) async {
  await showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    showDragHandle: true,
    builder: (context) =>
        _KitchenReportSheet(orderId: orderId, orderNumber: orderNumber),
  );
}

class _KitchenReportSheet extends StatefulWidget {
  const _KitchenReportSheet({
    required this.orderId,
    required this.orderNumber,
  });

  final String orderId;
  final String orderNumber;

  @override
  State<_KitchenReportSheet> createState() => _KitchenReportSheetState();
}

class _KitchenReportSheetState extends State<_KitchenReportSheet> {
  final _noteController = TextEditingController();
  final _orders = const OrderService();
  final _support = const SupportWhatsappClient();
  String _type = kitchenReportOptions.first.$1;
  var _busy = false;

  @override
  void dispose() {
    _noteController.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    setState(() => _busy = true);
    try {
      final jwt = await requireSessionJwt(context);
      if (!mounted) return;
      await _orders.logKitchenReport(
        sessionToken: jwt,
        orderId: widget.orderId,
        type: _type,
        note: _noteController.text,
      );
      final number = await _support.fetchNumber();
      if (!mounted) return;
      final label =
          kitchenReportOptions.firstWhere((option) => option.$1 == _type).$2;
      final uri = supportWhatsappUri(
        number,
        buildKitchenReportMessage(
          orderNumber: widget.orderNumber,
          problemLabel: label,
          note: _noteController.text,
        ),
      );
      final opened = await openExternalLink(
        context,
        uri,
        failureMessage: whatsAppLinkFailureMessage,
      );
      if (opened && mounted) {
        Navigator.of(context).pop();
      }
    } catch (error) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(friendlyErrorMessage(error))),
      );
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final bottom = MediaQuery.viewInsetsOf(context).bottom;
    return SingleChildScrollView(
      padding: EdgeInsets.fromLTRB(20, 8, 20, 20 + bottom),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(
            'بلّغ تكّة عن الطلب ${widget.orderNumber}',
            style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w800),
          ),
          const SizedBox(height: 8),
          const Text(
            'اختار نوع البلاغ. هنسجله عند تكّة ونفتح واتساب برسالة فيها رقم الطلب، وانت اللي بتدوس إرسال.',
          ),
          const SizedBox(height: 12),
          RadioGroup<String>(
            groupValue: _type,
            onChanged: (value) {
              if (_busy || value == null) return;
              setState(() => _type = value);
            },
            child: Column(
              children: [
                for (final option in kitchenReportOptions)
                  RadioListTile<String>(
                    value: option.$1,
                    contentPadding: EdgeInsets.zero,
                    title: Text(option.$2),
                  ),
              ],
            ),
          ),
          TextField(
            controller: _noteController,
            maxLines: 3,
            enabled: !_busy,
            decoration: const InputDecoration(hintText: 'تفاصيل (اختياري)'),
          ),
          const SizedBox(height: 14),
          FilledButton(
            onPressed: _busy ? null : _submit,
            child: Text(_busy ? 'جارٍ التسجيل...' : 'افتح واتساب'),
          ),
        ],
      ),
    );
  }
}

String buildKitchenReportMessage({
  required String orderNumber,
  required String problemLabel,
  String? note,
}) {
  final lines = <String>[
    'السلام عليكم، أنا مطبخ على تكّة ومحتاج أبلّغ عن مشكلة.',
    'رقم الطلب: ${orderNumber.trim()}',
    'المشكلة: ${problemLabel.trim()}',
  ];
  final trimmed = note?.trim() ?? '';
  if (trimmed.isNotEmpty) {
    lines.add('تفاصيل: $trimmed');
  }
  return lines.join('\n');
}
