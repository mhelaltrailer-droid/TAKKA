import 'dart:convert';

import 'package:http/http.dart' as http;

import '../../../core/config/app_config.dart';
import 'food_safety_pledge.dart';
import 'kitchen_id_gate.dart';

class KitchenManagementService {
  const KitchenManagementService();

  Uri _buildUri(String path) {
    final base = AppConfig.apiBaseUrl.endsWith('/')
        ? AppConfig.apiBaseUrl.substring(0, AppConfig.apiBaseUrl.length - 1)
        : AppConfig.apiBaseUrl;

    return Uri.parse('$base$path');
  }

  Future<KitchenProfileData?> loadProfile({
    required String sessionToken,
  }) async {
    final result = await loadProfileWithGate(sessionToken: sessionToken);
    return result.profile;
  }

  /// Same request as [loadProfile], also returning the national-ID gate
  /// (`idGate`: warn / blocked after N completed orders without an ID).
  Future<
      ({
        KitchenProfileData? profile,
        KitchenIdGate? idGate,
        FoodSafetyPledge? pledge,
      })>
      loadProfileWithGate({
    required String sessionToken,
  }) async {
    final response = await http.get(
      _buildUri('/api/kitchen/profile'),
      headers: {
        'Authorization': 'Bearer $sessionToken',
      },
    );

    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw Exception('Failed to load kitchen profile: ${response.body}');
    }

    final json = jsonDecode(response.body) as Map<String, dynamic>;
    final gateJson = json['idGate'];
    final idGate = gateJson is Map<String, dynamic>
        ? KitchenIdGate.fromJson(gateJson)
        : null;
    final pledge = FoodSafetyPledge.fromJson(json['foodSafetyPledge']);
    if (json['kitchen'] == null) {
      return (profile: null, idGate: idGate, pledge: pledge);
    }

    return (
      profile: KitchenProfileData.fromJson(
        json['kitchen'] as Map<String, dynamic>,
      ),
      idGate: idGate,
      pledge: pledge,
    );
  }

  Future<void> acceptFoodSafetyPledge({
    required String sessionToken,
    required int version,
  }) async {
    final response = await http.post(
      _buildUri('/api/kitchen/pledge'),
      headers: {
        'Authorization': 'Bearer $sessionToken',
        'Content-Type': 'application/json',
      },
      body: jsonEncode({'version': version}),
    );
    if (response.statusCode < 200 || response.statusCode >= 300) {
      String message = 'تعذر حفظ الموافقة.';
      try {
        final body = jsonDecode(response.body);
        if (body is Map && body['error'] is String) {
          message = body['error'] as String;
        }
      } catch (_) {}
      throw Exception(message);
    }
  }

  Future<void> saveProfile({
    required String sessionToken,
    required Map<String, dynamic> payload,
  }) async {
    final response = await http.post(
      _buildUri('/api/kitchen/profile'),
      headers: {
        'Authorization': 'Bearer $sessionToken',
        'Content-Type': 'application/json',
      },
      body: jsonEncode(payload),
    );

    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw Exception('Failed to save kitchen profile: ${response.body}');
    }
  }

  /// Moves the kitchen pin without re-submitting the whole profile
  /// (approval status is not touched).
  Future<void> updateLocation({
    required String sessionToken,
    required String regionName,
    required double latitude,
    required double longitude,
  }) async {
    final response = await http.patch(
      _buildUri('/api/kitchen/profile'),
      headers: {
        'Authorization': 'Bearer $sessionToken',
        'Content-Type': 'application/json',
      },
      body: jsonEncode({
        'regionName': regionName,
        'latitude': latitude,
        'longitude': longitude,
      }),
    );

    if (response.statusCode < 200 || response.statusCode >= 300) {
      String message = 'تعذر حفظ موقع المطبخ.';
      try {
        final body = jsonDecode(response.body);
        if (body is Map && body['error'] is String) {
          message = body['error'] as String;
        }
      } catch (_) {}
      throw Exception(message);
    }
  }

  Future<List<KitchenManagedMenuItem>> loadMenuItems({
    required String sessionToken,
  }) async {
    final response = await http.get(
      _buildUri('/api/kitchen/menu-items'),
      headers: {
        'Authorization': 'Bearer $sessionToken',
      },
    );

    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw Exception('Failed to load kitchen menu: ${response.body}');
    }

    final json = jsonDecode(response.body) as Map<String, dynamic>;
    return (json['menuItems'] as List<dynamic>? ?? const [])
        .map((item) => KitchenManagedMenuItem.fromJson(item as Map<String, dynamic>))
        .toList();
  }

  Future<void> createMenuItem({
    required String sessionToken,
    required Map<String, dynamic> payload,
  }) async {
    final response = await http.post(
      _buildUri('/api/kitchen/menu-items'),
      headers: {
        'Authorization': 'Bearer $sessionToken',
        'Content-Type': 'application/json',
      },
      body: jsonEncode(payload),
    );

    if (response.statusCode < 200 || response.statusCode >= 300) {
      String message = 'Failed to create menu item';
      try {
        final body = jsonDecode(response.body) as Map<String, dynamic>;
        message = body['error']?.toString() ?? message;
      } catch (_) {
        message = 'Failed to create menu item: ${response.body}';
      }
      throw Exception(message);
    }
  }

  Future<void> updateMenuItem({
    required String sessionToken,
    required Map<String, dynamic> payload,
  }) async {
    final response = await http.put(
      _buildUri('/api/kitchen/menu-items'),
      headers: {
        'Authorization': 'Bearer $sessionToken',
        'Content-Type': 'application/json',
      },
      body: jsonEncode(payload),
    );

    if (response.statusCode < 200 || response.statusCode >= 300) {
      String message = 'Failed to update menu item';
      try {
        final body = jsonDecode(response.body) as Map<String, dynamic>;
        message = body['error']?.toString() ?? message;
      } catch (_) {
        message = 'Failed to update menu item: ${response.body}';
      }
      throw Exception(message);
    }
  }

  Future<void> updateAvailability({
    required String sessionToken,
    required String menuItemId,
    required bool isAvailable,
  }) async {
    final response = await http.patch(
      _buildUri('/api/kitchen/menu-items/$menuItemId'),
      headers: {
        'Authorization': 'Bearer $sessionToken',
        'Content-Type': 'application/json',
      },
      body: jsonEncode({
        'isAvailable': isAvailable,
      }),
    );

    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw Exception('Failed to update menu item: ${response.body}');
    }
  }

  Future<void> deleteMenuItem({
    required String sessionToken,
    required String menuItemId,
  }) async {
    final response = await http.delete(
      _buildUri('/api/kitchen/menu-items/$menuItemId'),
      headers: {
        'Authorization': 'Bearer $sessionToken',
      },
    );

    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw Exception('Failed to delete menu item: ${response.body}');
    }
  }

  Future<KitchenOrderStatsResult> loadOrderStats({
    required String sessionToken,
    String? from,
    String? to,
  }) async {
    final params = <String, String>{};
    if (from != null && from.isNotEmpty) params['from'] = from;
    if (to != null && to.isNotEmpty) params['to'] = to;

    final response = await http.get(
      _buildUri('/api/kitchen/stats').replace(
        queryParameters: params.isEmpty ? null : params,
      ),
      headers: {'Authorization': 'Bearer $sessionToken'},
    );

    if (response.statusCode < 200 || response.statusCode >= 300) {
      String message = 'تعذر تحميل الإحصائيات';
      try {
        final body = jsonDecode(response.body) as Map<String, dynamic>;
        message = body['error']?.toString() ?? message;
      } catch (_) {}
      throw Exception(message);
    }

    final json = jsonDecode(response.body) as Map<String, dynamic>;
    return KitchenOrderStatsResult.fromJson(json);
  }

  Future<KitchenDishOfTheDay?> loadDishOfTheDay({
    required String sessionToken,
  }) async {
    final response = await http.get(
      _buildUri('/api/kitchen/dish-of-the-day'),
      headers: {'Authorization': 'Bearer $sessionToken'},
    );
    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw Exception('Failed to load dish of the day: ${response.body}');
    }
    final json = jsonDecode(response.body) as Map<String, dynamic>;
    final raw = json['dishOfTheDay'];
    if (raw == null) return null;
    return KitchenDishOfTheDay.fromJson(raw as Map<String, dynamic>);
  }

  Future<KitchenDishOfTheDay?> saveDishOfTheDay({
    required String sessionToken,
    required String menuItemId,
    required double dishOfTheDayPrice,
    int? dishOfTheDayQty,
  }) async {
    final response = await http.post(
      _buildUri('/api/kitchen/dish-of-the-day'),
      headers: {
        'Authorization': 'Bearer $sessionToken',
        'Content-Type': 'application/json',
      },
      body: jsonEncode({
        'menuItemId': menuItemId,
        'dishOfTheDayPrice': dishOfTheDayPrice,
        'dishOfTheDayQty': dishOfTheDayQty,
      }),
    );
    final json = jsonDecode(response.body) as Map<String, dynamic>;
    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw Exception(json['error']?.toString() ?? 'تعذر حفظ طبق اليوم');
    }
    final raw = json['dishOfTheDay'];
    if (raw == null) return null;
    return KitchenDishOfTheDay.fromJson(raw as Map<String, dynamic>);
  }

  Future<void> clearDishOfTheDay({required String sessionToken}) async {
    final response = await http.post(
      _buildUri('/api/kitchen/dish-of-the-day'),
      headers: {
        'Authorization': 'Bearer $sessionToken',
        'Content-Type': 'application/json',
      },
      body: jsonEncode({'clear': true}),
    );
    if (response.statusCode < 200 || response.statusCode >= 300) {
      final json = jsonDecode(response.body) as Map<String, dynamic>;
      throw Exception(json['error']?.toString() ?? 'تعذر إلغاء طبق اليوم');
    }
  }

  Future<KitchenFlashOffer?> loadActiveFlashOffer({
    required String sessionToken,
  }) async {
    final response = await http.get(
      _buildUri('/api/kitchen/flash-offers'),
      headers: {'Authorization': 'Bearer $sessionToken'},
    );
    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw Exception('Failed to load flash offers: ${response.body}');
    }
    final json = jsonDecode(response.body) as Map<String, dynamic>;
    final raw = json['activeFlashOffer'];
    if (raw == null) return null;
    return KitchenFlashOffer.fromJson(raw as Map<String, dynamic>);
  }

  Future<KitchenFlashOffer> createFlashOffer({
    required String sessionToken,
    required String menuItemId,
    required double offerPrice,
    required int quantity,
    required int durationHours,
  }) async {
    final response = await http.post(
      _buildUri('/api/kitchen/flash-offers'),
      headers: {
        'Authorization': 'Bearer $sessionToken',
        'Content-Type': 'application/json',
      },
      body: jsonEncode({
        'menuItemId': menuItemId,
        'offerPrice': offerPrice,
        'quantity': quantity,
        'durationHours': durationHours,
      }),
    );
    final json = jsonDecode(response.body) as Map<String, dynamic>;
    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw Exception(json['error']?.toString() ?? 'تعذر إنشاء العرض');
    }
    return KitchenFlashOffer.fromJson(
      json['activeFlashOffer'] as Map<String, dynamic>,
    );
  }

  Future<void> endFlashOffer({
    required String sessionToken,
    required String offerId,
  }) async {
    final response = await http.post(
      _buildUri('/api/kitchen/flash-offers/$offerId/end'),
      headers: {'Authorization': 'Bearer $sessionToken'},
    );
    if (response.statusCode < 200 || response.statusCode >= 300) {
      final json = jsonDecode(response.body) as Map<String, dynamic>;
      throw Exception(json['error']?.toString() ?? 'تعذر إنهاء العرض');
    }
  }

  Future<String> updateKitchenAvailability({
    required String sessionToken,
    required String availabilityStatus,
  }) async {
    final response = await http.patch(
      _buildUri('/api/kitchen/availability'),
      headers: {
        'Authorization': 'Bearer $sessionToken',
        'Content-Type': 'application/json',
      },
      body: jsonEncode({
        'availabilityStatus': availabilityStatus,
      }),
    );

    final json = jsonDecode(response.body) as Map<String, dynamic>;
    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw Exception(
        json['error']?.toString() ?? 'تعذر تحديث حالة المطبخ',
      );
    }

    return json['availabilityStatus']?.toString() ?? availabilityStatus;
  }

  Future<void> acknowledgeSuspension({
    required String sessionToken,
  }) async {
    final response = await http.post(
      _buildUri('/api/kitchen/suspension/acknowledge'),
      headers: {'Authorization': 'Bearer $sessionToken'},
    );
    final json = jsonDecode(response.body) as Map<String, dynamic>;
    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw Exception(
        json['error']?.toString() ?? 'تعذر تأكيد قراءة التنبيه',
      );
    }
    if (json['requiresAdmin'] == true) {
      throw Exception('الإيقاف ده محتاج إعادة تفعيل من إدارة تكّة.');
    }
  }
}

class KitchenProfileData {
  const KitchenProfileData({
    required this.kitchenName,
    required this.description,
    required this.phoneNumber,
    required this.cityName,
    required this.regionName,
    required this.addressLine,
    required this.logoUrl,
    required this.coverImageUrl,
    required this.instapayHandle,
    required this.instapayLink,
    required this.nationalIdImageUrl,
    required this.approvalStatus,
    required this.availabilityStatus,
    required this.rejectionReason,
    required this.suspendedAt,
    required this.suspensionReason,
    required this.suspensionLevel,
    this.latitude,
    this.longitude,
  });

  factory KitchenProfileData.fromJson(Map<String, dynamic> json) {
    final region = (json['region'] as Map<String, dynamic>?) ?? const {};
    final paymentMethods = (json['paymentMethods'] as List<dynamic>? ?? const []);
    final payment = paymentMethods.isNotEmpty
        ? paymentMethods.first as Map<String, dynamic>
        : const <String, dynamic>{};

    final documents = (json['documents'] as List<dynamic>? ?? const []);
    final nationalIdDoc = documents.isNotEmpty
        ? documents.first as Map<String, dynamic>
        : const <String, dynamic>{};

    return KitchenProfileData(
      kitchenName: json['kitchenName']?.toString() ?? '',
      description: json['description']?.toString(),
      phoneNumber: json['phoneNumber']?.toString() ?? '',
      cityName: json['cityName']?.toString() ?? '',
      regionName: region['regionName']?.toString() ?? '',
      addressLine: json['addressLine']?.toString() ?? '',
      logoUrl: json['logoUrl']?.toString(),
      coverImageUrl: json['coverImageUrl']?.toString(),
      instapayHandle: payment['accountNumberOrHandle']?.toString(),
      instapayLink: payment['paymentLink']?.toString(),
      nationalIdImageUrl: nationalIdDoc['fileUrl']?.toString(),
      approvalStatus: json['approvalStatus']?.toString() ?? 'PENDING',
      availabilityStatus: json['availabilityStatus']?.toString() ?? 'CLOSED',
      rejectionReason: json['rejectionReason']?.toString(),
      suspendedAt: DateTime.tryParse(json['suspendedAt']?.toString() ?? ''),
      suspensionReason: json['suspensionReason']?.toString(),
      suspensionLevel: json['suspensionLevel']?.toString(),
      latitude: (json['latitude'] as num?)?.toDouble(),
      longitude: (json['longitude'] as num?)?.toDouble(),
    );
  }

  KitchenProfileData copyWith({
    String? availabilityStatus,
  }) {
    return KitchenProfileData(
      kitchenName: kitchenName,
      description: description,
      phoneNumber: phoneNumber,
      cityName: cityName,
      regionName: regionName,
      addressLine: addressLine,
      logoUrl: logoUrl,
      coverImageUrl: coverImageUrl,
      instapayHandle: instapayHandle,
      instapayLink: instapayLink,
      nationalIdImageUrl: nationalIdImageUrl,
      approvalStatus: approvalStatus,
      availabilityStatus: availabilityStatus ?? this.availabilityStatus,
      rejectionReason: rejectionReason,
      suspendedAt: suspendedAt,
      suspensionReason: suspensionReason,
      suspensionLevel: suspensionLevel,
      latitude: latitude,
      longitude: longitude,
    );
  }

  final String kitchenName;
  final String? description;
  final String phoneNumber;
  final String cityName;
  final String regionName;
  final String addressLine;
  final String? logoUrl;
  final String? coverImageUrl;
  final String? instapayHandle;
  final String? instapayLink;
  final String? nationalIdImageUrl;
  final String approvalStatus;
  final String availabilityStatus;
  final String? rejectionReason;
  final DateTime? suspendedAt;
  final String? suspensionReason;
  final String? suspensionLevel;
  final double? latitude;
  final double? longitude;

  bool get isSuspended => suspendedAt != null;
  bool get canAcknowledgeSuspension =>
      isSuspended && suspensionLevel != 'LEVEL_2';
}

class KitchenManagedMenuItem {
  const KitchenManagedMenuItem({
    required this.id,
    required this.name,
    required this.description,
    required this.imageUrl,
    required this.categoryId,
    required this.orderReadiness,
    required this.basePrice,
    required this.discountedPrice,
    required this.depositAmount,
    required this.isAvailable,
    required this.approvalStatus,
    required this.rejectionReason,
    required this.draftStatus,
    required this.draftRejectionReason,
    required this.isDishOfTheDay,
  });

  factory KitchenManagedMenuItem.fromJson(Map<String, dynamic> json) {
    return KitchenManagedMenuItem(
      id: json['id']?.toString() ?? '',
      name: json['name']?.toString() ?? '',
      description: json['description']?.toString(),
      imageUrl: json['imageUrl']?.toString(),
      categoryId: json['categoryId']?.toString() ?? 'meals',
      orderReadiness:
          json['orderReadiness']?.toString() ?? 'AVAILABLE_NOW',
      basePrice: double.tryParse(json['basePrice']?.toString() ?? '') ?? 0,
      discountedPrice:
          double.tryParse(json['discountedPrice']?.toString() ?? ''),
      depositAmount:
          double.tryParse(json['depositAmount']?.toString() ?? '') ?? 0,
      isAvailable: json['isAvailable'] == true,
      approvalStatus: json['approvalStatus']?.toString() ?? 'APPROVED',
      rejectionReason: json['rejectionReason']?.toString(),
      draftStatus: json['draftStatus']?.toString(),
      draftRejectionReason: json['draftRejectionReason']?.toString(),
      isDishOfTheDay: json['isDishOfTheDay'] == true,
    );
  }

  final String id;
  final String name;
  final String? description;
  final String? imageUrl;
  final String categoryId;
  final String orderReadiness;
  final double basePrice;
  final double? discountedPrice;
  final double depositAmount;
  final bool isAvailable;
  final String approvalStatus;
  final String? rejectionReason;
  final String? draftStatus;
  final String? draftRejectionReason;
  final bool isDishOfTheDay;

  double get catalogOfferDefault {
    final discounted = discountedPrice;
    if (discounted != null && discounted > 0 && discounted < basePrice) {
      return discounted;
    }
    return basePrice;
  }
}

class KitchenDishOfTheDay {
  const KitchenDishOfTheDay({
    required this.menuItemId,
    required this.name,
    required this.basePrice,
    required this.dishOfTheDayPrice,
    required this.dishOfTheDayQty,
  });

  factory KitchenDishOfTheDay.fromJson(Map<String, dynamic> json) {
    return KitchenDishOfTheDay(
      menuItemId: json['menuItemId']?.toString() ?? '',
      name: json['name']?.toString() ?? '',
      basePrice: double.tryParse(json['basePrice']?.toString() ?? '') ?? 0,
      dishOfTheDayPrice:
          double.tryParse(json['dishOfTheDayPrice']?.toString() ?? '') ?? 0,
      dishOfTheDayQty: (json['dishOfTheDayQty'] as num?)?.toInt(),
    );
  }

  final String menuItemId;
  final String name;
  final double basePrice;
  final double dishOfTheDayPrice;
  final int? dishOfTheDayQty;
}

class KitchenFlashOffer {
  const KitchenFlashOffer({
    required this.id,
    required this.menuItemId,
    required this.itemName,
    required this.basePrice,
    required this.offerPrice,
    required this.quantityLeft,
    required this.endsAt,
  });

  factory KitchenFlashOffer.fromJson(Map<String, dynamic> json) {
    return KitchenFlashOffer(
      id: json['id']?.toString() ?? '',
      menuItemId: json['menuItemId']?.toString() ?? '',
      itemName: json['itemName']?.toString() ?? '',
      basePrice: double.tryParse(json['basePrice']?.toString() ?? '') ?? 0,
      offerPrice: double.tryParse(json['offerPrice']?.toString() ?? '') ?? 0,
      quantityLeft: (json['quantityLeft'] as num?)?.toInt() ?? 0,
      endsAt: DateTime.tryParse(json['endsAt']?.toString() ?? '') ??
          DateTime.now(),
    );
  }

  final String id;
  final String menuItemId;
  final String itemName;
  final double basePrice;
  final double offerPrice;
  final int quantityLeft;
  final DateTime endsAt;
}

class KitchenOrderStatsResult {
  const KitchenOrderStatsResult({
    required this.kitchenName,
    required this.from,
    required this.to,
    required this.stats,
  });

  factory KitchenOrderStatsResult.fromJson(Map<String, dynamic> json) {
    return KitchenOrderStatsResult(
      kitchenName: json['kitchenName']?.toString() ?? '',
      from: json['from']?.toString() ?? '',
      to: json['to']?.toString() ?? '',
      stats: KitchenOrderStats.fromJson(
        json['stats'] as Map<String, dynamic>? ?? const {},
      ),
    );
  }

  final String kitchenName;
  final String from;
  final String to;
  final KitchenOrderStats stats;
}

class KitchenOrderStats {
  const KitchenOrderStats({
    required this.totalOrders,
    required this.completed,
    required this.cancelledTotal,
    required this.cancelledByCustomer,
    required this.rejectedByKitchen,
    required this.inProgress,
    required this.salesCompleted,
    required this.completionRate,
    required this.viewsTotal,
    required this.uniqueVisitors,
    required this.conversionRate,
  });

  factory KitchenOrderStats.fromJson(Map<String, dynamic> json) {
    return KitchenOrderStats(
      totalOrders: (json['totalOrders'] as num?)?.toInt() ?? 0,
      completed: (json['completed'] as num?)?.toInt() ?? 0,
      cancelledTotal: (json['cancelledTotal'] as num?)?.toInt() ?? 0,
      cancelledByCustomer: (json['cancelledByCustomer'] as num?)?.toInt() ?? 0,
      rejectedByKitchen: (json['rejectedByKitchen'] as num?)?.toInt() ?? 0,
      inProgress: (json['inProgress'] as num?)?.toInt() ?? 0,
      salesCompleted:
          double.tryParse(json['salesCompleted']?.toString() ?? '') ?? 0,
      completionRate:
          double.tryParse(json['completionRate']?.toString() ?? '') ?? 0,
      viewsTotal: (json['viewsTotal'] as num?)?.toInt() ?? 0,
      uniqueVisitors: (json['uniqueVisitors'] as num?)?.toInt() ?? 0,
      conversionRate:
          double.tryParse(json['conversionRate']?.toString() ?? '') ?? 0,
    );
  }

  final int totalOrders;
  final int completed;
  final int cancelledTotal;
  final int cancelledByCustomer;
  final int rejectedByKitchen;
  final int inProgress;
  final double salesCompleted;
  final double completionRate;
  final int viewsTotal;
  final int uniqueVisitors;
  final double conversionRate;
}

