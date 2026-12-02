/// Kitchen national-ID gate from `GET /api/kitchen/profile` (`idGate`).
class KitchenIdGate {
  const KitchenIdGate({
    required this.state,
    required this.completedOrders,
    required this.warnAfterOrders,
    required this.blockAfterOrders,
    required this.hasId,
    this.message,
  });

  factory KitchenIdGate.fromJson(Map<String, dynamic> json) {
    return KitchenIdGate(
      state: json['state']?.toString() ?? 'off',
      completedOrders: (json['completedOrders'] as num?)?.toInt() ?? 0,
      warnAfterOrders: (json['warnAfterOrders'] as num?)?.toInt() ?? 0,
      blockAfterOrders: (json['blockAfterOrders'] as num?)?.toInt() ?? 0,
      hasId: json['hasId'] == true,
      message: json['message']?.toString(),
    );
  }

  /// off | ok | warn | blocked
  final String state;
  final int completedOrders;
  final int warnAfterOrders;
  final int blockAfterOrders;
  final bool hasId;
  final String? message;

  bool get isWarn => state == 'warn';
  bool get isBlocked => state == 'blocked';
  bool get showBanner => (isWarn || isBlocked) && !hasId;
}
