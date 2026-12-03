/// Server states of a courier profile (`CourierStatus` on the server).
enum CourierStatusKind { pending, accepted, rejected, suspended }

CourierStatusKind courierStatusFromApi(String? value) {
  switch (value) {
    case 'ACCEPTED':
      return CourierStatusKind.accepted;
    case 'REJECTED':
      return CourierStatusKind.rejected;
    case 'SUSPENDED':
      return CourierStatusKind.suspended;
    default:
      return CourierStatusKind.pending;
  }
}

/// Used only when an older server does not send `vehicleTypes`.
const defaultCourierVehicleTypes = <String>['motorcycle', 'bicycle'];

/// Parses the server's enabled vehicle ids. Unknown ids are dropped; an empty
/// or missing list falls back to the defaults so the picker is never empty.
List<String> courierVehicleTypesFromApi(Object? raw) {
  const known = {'motorcycle', 'bicycle', 'walking', 'car'};
  if (raw is List) {
    final types = [
      for (final item in raw)
        if (known.contains(item.toString())) item.toString(),
    ];
    if (types.isNotEmpty) return types;
  }
  return defaultCourierVehicleTypes;
}

/// Document types the server accepts (`CourierDocumentType`).
enum CourierDocType {
  nationalIdFront('NATIONAL_ID_FRONT', 'البطاقة (الوش)', true),
  nationalIdBack('NATIONAL_ID_BACK', 'البطاقة (الضهر)', true),
  selfie('SELFIE', 'سيلفي مباشر', true),
  license('LICENSE', 'رخصة القيادة (اختياري)', false),
  vehicle('VEHICLE', 'صورة المركبة (اختياري)', false);

  const CourierDocType(this.apiValue, this.label, this.required);

  final String apiValue;
  final String label;
  final bool required;

  /// The selfie is always taken live; no gallery. ID photos are camera-first too.
  bool get cameraOnly => this == CourierDocType.selfie;

  static CourierDocType? fromApi(String? value) {
    for (final type in CourierDocType.values) {
      if (type.apiValue == value) return type;
    }
    return null;
  }
}

class CourierDocumentState {
  const CourierDocumentState({
    required this.type,
    required this.status,
    this.reviewNotes,
  });

  final CourierDocType type;

  /// PENDING / APPROVED / REJECTED
  final String status;
  final String? reviewNotes;

  bool get rejected => status == 'REJECTED';
}

class CourierReferralCodeInfo {
  const CourierReferralCodeInfo({
    required this.code,
    required this.used,
    required this.max,
    required this.active,
  });

  final String code;
  final int used;
  final int max;
  final bool active;

  int get remaining => (max - used).clamp(0, max);
}

class CourierMe {
  const CourierMe({
    required this.registered,
    required this.signupEnabled,
    required this.codeRequired,
    this.vehicleTypes = defaultCourierVehicleTypes,
    this.status = CourierStatusKind.pending,
    this.rejectionReason,
    this.phoneVerified = false,
    this.vehicleType,
    this.documents = const [],
    this.canReceiveOrders = false,
    this.blockedReason,
    this.referralCode,
  });

  factory CourierMe.fromJson(Map<String, dynamic> json) {
    final registered = json['registered'] == true;
    final docs = <CourierDocumentState>[];
    final documents = json['documents'];
    if (documents is Map && documents['items'] is List) {
      for (final raw in documents['items'] as List) {
        if (raw is! Map) continue;
        final type = CourierDocType.fromApi(raw['type']?.toString());
        if (type == null) continue;
        docs.add(
          CourierDocumentState(
            type: type,
            status: raw['status']?.toString() ?? 'PENDING',
            reviewNotes: raw['reviewNotes']?.toString(),
          ),
        );
      }
    }

    final readiness = json['readiness'];
    final code = json['referralCode'];

    return CourierMe(
      registered: registered,
      signupEnabled: json['signupEnabled'] == true,
      codeRequired: json['codeRequired'] != false,
      vehicleTypes: courierVehicleTypesFromApi(json['vehicleTypes']),
      status: courierStatusFromApi(json['status']?.toString()),
      rejectionReason: json['rejectionReason']?.toString(),
      phoneVerified: json['phoneVerified'] == true,
      vehicleType: json['vehicleType']?.toString(),
      documents: docs,
      canReceiveOrders:
          readiness is Map && readiness['canReceiveOrders'] == true,
      blockedReason: readiness is Map
          ? readiness['blockedReason']?.toString()
          : null,
      referralCode: code is Map
          ? CourierReferralCodeInfo(
              code: code['code']?.toString() ?? '',
              used: (code['used'] as num?)?.toInt() ?? 0,
              max: (code['max'] as num?)?.toInt() ?? 0,
              active: code['status']?.toString() == 'ACTIVE',
            )
          : null,
    );
  }

  final bool registered;
  final bool signupEnabled;
  final bool codeRequired;

  /// Vehicle ids the admin currently offers for signup.
  final List<String> vehicleTypes;
  final CourierStatusKind status;
  final String? rejectionReason;
  final bool phoneVerified;
  final String? vehicleType;
  final List<CourierDocumentState> documents;
  final bool canReceiveOrders;
  final String? blockedReason;
  final CourierReferralCodeInfo? referralCode;

  /// Motorcycle and car couriers can also add license / vehicle photos.
  bool get vehicleNeedsLicense =>
      vehicleType == 'motorcycle' || vehicleType == 'car';

  CourierDocumentState? documentOf(CourierDocType type) {
    for (final doc in documents) {
      if (doc.type == type) return doc;
    }
    return null;
  }

  /// Required photos still missing (a photo the admin rejected counts as missing).
  List<CourierDocType> get missingRequired => [
    for (final type in CourierDocType.values)
      if (type.required &&
          (documentOf(type) == null || documentOf(type)!.rejected))
        type,
  ];

  /// The entry point to «اشتغل مندوب» is shown only when signup is open
  /// (admin switch) or the person already registered.
  bool get showEntry => registered || signupEnabled;
}
