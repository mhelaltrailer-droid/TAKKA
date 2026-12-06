import 'maps_links.dart';
import 'obour_geofence.dart';

/// Who the pin is for. Only changes the wording of the messages.
enum PinSubject { delivery, kitchen }

/// Shown when the person has no pin yet or the pin is outside Obour.
String pinOutsideHint(PinSubject subject) => switch (subject) {
  PinSubject.delivery => 'لازم يكون العنوان جوه مدينة العبور',
  PinSubject.kitchen => 'لازم يكون المطبخ جوه مدينة العبور',
};

/// GPS says the person is outside Obour: the map opens on the district and
/// asks them to place the pin on the real spot.
String pinGpsOutsideMessage(PinSubject subject) => switch (subject) {
  PinSubject.delivery =>
    'إنت دلوقتي بره العبور. حرّك الدبوس على مكان التوصيل بالظبط',
  PinSubject.kitchen =>
    'إنت دلوقتي بره العبور. حرّك الدبوس على مكان مطبخك بالظبط',
};

/// Pin is inside Obour: ask for a last visual check.
String pinConfirmMessage(PinSubject subject) => switch (subject) {
  PinSubject.delivery =>
    'اتأكد إن الدبوس على مكان التوصيل بالظبط، ولو مش مظبوط حرّكه',
  PinSubject.kitchen =>
    'اتأكد إن الدبوس على مكان مطبخك بالظبط، ولو مش مظبوط حرّكه',
};

/// Same polygon check as the district detector (admin-editable at runtime).
bool isInsideObour(double latitude, double longitude) {
  return detectObourDistrict(latitude, longitude).status !=
      ObourDetectStatus.outsideCity;
}

/// Non-null when the pin must not be saved: it is outside Obour.
/// A missing pin is not "blocked" here — callers decide if a pin is required.
String? pinBlockedHint(
  PinSubject subject,
  double? latitude,
  double? longitude,
) {
  if (latitude == null || longitude == null) {
    return null;
  }
  return isInsideObour(latitude, longitude) ? null : pinOutsideHint(subject);
}

/// Where the map opens when there is no usable pin: the middle of the chosen
/// district, otherwise the middle of Obour.
({double lat, double lng}) pinStartCenter(String? districtName) {
  if (districtName != null && districtName.isNotEmpty) {
    for (final polygon in activeObourDistrictPolygons) {
      if (polygon.name != districtName || polygon.ring.length < 4) continue;
      final points = polygon.ring.sublist(0, polygon.ring.length - 1);
      final lat =
          points.fold<double>(0, (sum, p) => sum + p.lat) / points.length;
      final lng =
          points.fold<double>(0, (sum, p) => sum + p.lng) / points.length;
      if (isInsideObour(lat, lng)) {
        return (lat: lat, lng: lng);
      }
    }
  }
  return (lat: obourMapCenterLat, lng: obourMapCenterLng);
}
