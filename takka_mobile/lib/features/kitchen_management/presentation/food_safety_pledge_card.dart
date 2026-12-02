import 'package:flutter/material.dart';

import '../data/food_safety_pledge.dart';

/// Asks the kitchen to read and accept the food-safety pledge. Amber while it
/// is optional, red once the admin made it mandatory (new orders are blocked
/// until accepted). The text comes from the server.
class FoodSafetyPledgeCard extends StatelessWidget {
  const FoodSafetyPledgeCard({
    super.key,
    required this.pledge,
    required this.onAccept,
    this.busy = false,
  });

  final FoodSafetyPledge pledge;
  final Future<void> Function() onAccept;
  final bool busy;

  @override
  Widget build(BuildContext context) {
    final blocked = pledge.blocksOrders;
    final color = blocked ? const Color(0xFFC62828) : const Color(0xFFB26A00);
    final background =
        blocked ? const Color(0xFFFFEBEE) : const Color(0xFFFFF4E0);
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: background,
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: color.withValues(alpha: 0.4)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              Icon(Icons.health_and_safety_outlined, color: color),
              const SizedBox(width: 10),
              Expanded(
                child: Text(
                  'تعهد سلامة الغذاء',
                  style: TextStyle(fontWeight: FontWeight.w800, color: color),
                ),
              ),
            ],
          ),
          const SizedBox(height: 8),
          Text(
            blocked
                ? 'لازم توافق على التعهد عشان تقدر تقبل طلبات جديدة.'
                : 'اقرأ التعهد ووافق عليه. ده بيطمّن العملاء على مطبخك.',
            style: const TextStyle(height: 1.6),
          ),
          const SizedBox(height: 12),
          FilledButton.icon(
            onPressed: busy ? null : () => _open(context),
            style: FilledButton.styleFrom(backgroundColor: color),
            icon: const Icon(Icons.fact_check_outlined),
            label: Text(busy ? 'جارٍ الحفظ...' : 'اقرأ ووافق'),
          ),
        ],
      ),
    );
  }

  Future<void> _open(BuildContext context) async {
    final accepted = await showDialog<bool>(
      context: context,
      builder: (context) => _PledgeDialog(text: pledge.text),
    );
    if (accepted == true) {
      await onAccept();
    }
  }
}

class _PledgeDialog extends StatefulWidget {
  const _PledgeDialog({required this.text});

  final String text;

  @override
  State<_PledgeDialog> createState() => _PledgeDialogState();
}

class _PledgeDialogState extends State<_PledgeDialog> {
  var _checked = false;

  @override
  Widget build(BuildContext context) {
    return AlertDialog(
      title: const Text('تعهد سلامة الغذاء'),
      content: SingleChildScrollView(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(widget.text, style: const TextStyle(height: 1.8)),
            const SizedBox(height: 12),
            CheckboxListTile(
              value: _checked,
              onChanged: (value) => setState(() => _checked = value == true),
              contentPadding: EdgeInsets.zero,
              controlAffinity: ListTileControlAffinity.leading,
              title: const Text('قرأت التعهد وأوافق عليه'),
            ),
          ],
        ),
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.of(context).pop(false),
          child: const Text('لاحقًا'),
        ),
        FilledButton(
          onPressed: _checked ? () => Navigator.of(context).pop(true) : null,
          child: const Text('أوافق'),
        ),
      ],
    );
  }
}
