import 'obour_geofence.dart';

/// Why the delivery header has (or has not) a district after the first GPS try.
enum LocationOutcome {
  /// GPS put the person inside a known Obour district.
  inDistrict,

  /// Inside Obour, but no district polygon matches (or the admin removed it).
  inCityUnclear,

  /// GPS worked and the person is outside Obour.
  outsideCity,

  /// Permission denied, location services off, timeout, or any other failure.
  unavailable,
}

/// Header title while no district is selected. Opens the admin-defined list.
const pickDistrictLabel = 'اختار الحي';

/// Shown when the person is outside the service area. Browsing stays open.
const notServedMessage = 'لسه مش بنوصل لمنطقتك';

/// Maps a geofence result to an outcome. [knownDistricts] is the admin list
/// from `/api/discovery/districts`; a polygon name not in it counts as unclear.
LocationOutcome outcomeFromDetection(
  ObourDetectResult result, {
  required List<String> knownDistricts,
}) {
  switch (result.status) {
    case ObourDetectStatus.district:
      return knownDistricts.contains(result.districtName)
          ? LocationOutcome.inDistrict
          : LocationOutcome.inCityUnclear;
    case ObourDetectStatus.cityOnly:
      return LocationOutcome.inCityUnclear;
    case ObourDetectStatus.outsideCity:
      return LocationOutcome.outsideCity;
  }
}

/// «لسه مش بنوصل لمنطقتك» only while nothing is selected: once the person
/// picks an Obour district themselves, the message goes away.
bool shouldShowNotServed(LocationOutcome? outcome, String selectedDistrict) {
  return outcome == LocationOutcome.outsideCity && selectedDistrict.isEmpty;
}

/// The picker opens by itself once, on the very first open with no district.
bool shouldAutoOpenDistrictPicker({
  required String selectedDistrict,
  required bool alreadyPrompted,
}) {
  return selectedDistrict.isEmpty && !alreadyPrompted;
}
