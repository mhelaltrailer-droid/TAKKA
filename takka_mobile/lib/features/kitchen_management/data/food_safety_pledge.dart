/// Food-safety pledge from `GET /api/kitchen/profile` (`foodSafetyPledge`).
/// The text, the version and whether it is mandatory are admin-editable.
class FoodSafetyPledge {
  const FoodSafetyPledge({
    required this.required,
    required this.version,
    required this.text,
    required this.acceptedAt,
    required this.needsAcceptance,
    required this.blocksOrders,
  });

  static FoodSafetyPledge? fromJson(Object? raw) {
    if (raw is! Map) return null;
    return FoodSafetyPledge(
      required: raw['required'] == true,
      version: (raw['version'] as num?)?.toInt() ?? 1,
      text: raw['text']?.toString() ?? '',
      acceptedAt: DateTime.tryParse(raw['acceptedAt']?.toString() ?? ''),
      needsAcceptance: raw['needsAcceptance'] == true,
      blocksOrders: raw['blocksOrders'] == true,
    );
  }

  final bool required;
  final int version;
  final String text;
  final DateTime? acceptedAt;
  final bool needsAcceptance;
  final bool blocksOrders;

  /// Only nag the kitchen while there is something to accept.
  bool get showCard => needsAcceptance && text.trim().isNotEmpty;
}
