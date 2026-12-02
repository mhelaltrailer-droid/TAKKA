import 'package:flutter/material.dart';

import '../data/kitchen_id_gate.dart';

/// Warns a kitchen that it must upload its national ID: amber at the warning
/// threshold, red once new orders are blocked. Texts come from the server
/// (thresholds are admin-editable), so this only decides the look.
class KitchenIdGateBanner extends StatelessWidget {
  const KitchenIdGateBanner({
    super.key,
    required this.gate,
    required this.onUploadId,
  });

  final KitchenIdGate gate;
  final VoidCallback onUploadId;

  @override
  Widget build(BuildContext context) {
    final blocked = gate.isBlocked;
    final color = blocked ? const Color(0xFFC62828) : const Color(0xFFB26A00);
    final background =
        blocked ? const Color(0xFFFFEBEE) : const Color(0xFFFFF4E0);
    final fallback = blocked
        ? 'لازم ترفع صورة بطاقتك عشان تقدر تقبل طلبات جديدة.'
        : 'ارفع صورة بطاقتك قريب عشان تفضل تقبل طلبات.';
    final message = (gate.message ?? '').trim().isEmpty ? fallback : gate.message!;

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
              Icon(
                blocked ? Icons.block_rounded : Icons.warning_amber_rounded,
                color: color,
              ),
              const SizedBox(width: 10),
              Expanded(
                child: Text(
                  blocked ? 'استقبال الطلبات الجديدة متوقف' : 'ارفع صورة البطاقة',
                  style: TextStyle(fontWeight: FontWeight.w800, color: color),
                ),
              ),
            ],
          ),
          const SizedBox(height: 8),
          Text(message, style: const TextStyle(height: 1.6)),
          const SizedBox(height: 12),
          FilledButton.icon(
            onPressed: onUploadId,
            style: FilledButton.styleFrom(backgroundColor: color),
            icon: const Icon(Icons.badge_outlined),
            label: const Text('ارفع صورة البطاقة'),
          ),
        ],
      ),
    );
  }
}
