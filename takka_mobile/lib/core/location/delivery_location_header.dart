import 'dart:async';

import 'package:flutter/material.dart';
import 'package:geocoding/geocoding.dart';
import 'package:geolocator/geolocator.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../theme/app_theme.dart';
import '../ui/takka_skeletons.dart';
import 'obour_areas.dart';
import 'location_outcome.dart';
import 'obour_geofence.dart';
import 'street_label.dart';

const _selectedDistrictKey = 'takka.selectedObourDistrict';
const _currentDistrictKey = 'takka.currentObourDistrict';
const _locationModeKey = 'takka.deliveryLocationMode';
const _streetNameKey = 'takka.currentStreetName';
const _pickerPromptedKey = 'takka.districtPickerPrompted';

enum _LocationMode { current, other }

typedef _ApplyLocation = void Function(
  String selected,
  String current,
  _LocationMode mode, {
  double? latitude,
  double? longitude,
  bool preserveStreet,
});

class DeliveryLocationHeader extends StatefulWidget {
  const DeliveryLocationHeader({
    super.key,
    required this.onDistrictChanged,
  });

  final ValueChanged<String> onDistrictChanged;

  @override
  State<DeliveryLocationHeader> createState() => _DeliveryLocationHeaderState();
}

class _SavedLocation {
  const _SavedLocation({
    required this.selected,
    required this.current,
    required this.mode,
    required this.street,
  });

  final String selected;
  final String current;
  final _LocationMode mode;
  final String street;
}

class _DetectedDistrict {
  const _DetectedDistrict({
    required this.name,
    required this.latitude,
    required this.longitude,
  });

  final String name;
  final double latitude;
  final double longitude;
}

class _DetectionAttempt {
  const _DetectionAttempt(this.outcome, [this.district]);

  final LocationOutcome outcome;
  final _DetectedDistrict? district;
}

class _DeliveryLocationHeaderState extends State<DeliveryLocationHeader> {
  static const _gpsTimeout = Duration(seconds: 10);
  static const _geocodeTimeout = Duration(seconds: 3);

  String _selectedDistrict = '';
  String _currentDistrict = '';
  String _streetName = '';
  _LocationMode _mode = _LocationMode.current;
  var _resolvingLocation = true;
  var _bootstrapping = false;
  int _streetResolveGen = 0;
  LocationOutcome? _outcome;

  @override
  void initState() {
    super.initState();
    _bootstrap();
  }

  Future<_SavedLocation> _readSaved() async {
    final prefs = await SharedPreferences.getInstance();
    final selected = prefs.getString(_selectedDistrictKey) ?? '';
    final current = prefs.getString(_currentDistrictKey) ?? '';
    final modeRaw = prefs.getString(_locationModeKey);
    final mode =
        modeRaw == 'other' ? _LocationMode.other : _LocationMode.current;
    final street = mode == _LocationMode.other
        ? ''
        : (prefs.getString(_streetNameKey) ?? '');
    return _SavedLocation(
      selected: selected,
      current: current.isNotEmpty ? current : selected,
      mode: mode,
      street: street,
    );
  }

  /// Device language → `en` or `ar` for on-device reverse geocoding.
  String _geocodingLocaleIdentifier() {
    final code =
        WidgetsBinding.instance.platformDispatcher.locale.languageCode;
    return code.toLowerCase().startsWith('en') ? 'en' : 'ar';
  }

  /// Districts + polygons → GPS first → fallback to saved → «اختر الحي».
  Future<void> _bootstrap() async {
    if (_bootstrapping) return;
    _bootstrapping = true;
    if (mounted) {
      setState(() => _resolvingLocation = true);
    }

    try {
      final districts = await loadObourDistricts();
      final saved = await _readSaved();
      final attempt = await _tryDetectDistrict(districts);
      final detected = attempt.district;

      if (!mounted) return;
      _outcome = attempt.outcome;

      if (detected != null) {
        await _persist(
          selected: detected.name,
          current: detected.name,
          mode: _LocationMode.current,
          street: '',
          resolving: false,
        );
        // Never block district UI on reverse geocoding.
        unawaited(
          _resolveStreet(
            latitude: detected.latitude,
            longitude: detected.longitude,
          ),
        );
        return;
      }

      if (saved.selected.isNotEmpty) {
        await _persist(
          selected: saved.selected,
          current: saved.current,
          mode: saved.mode,
          street: saved.street,
          resolving: false,
        );
        return;
      }

      setState(() {
        _selectedDistrict = '';
        _currentDistrict = '';
        _streetName = '';
        _mode = _LocationMode.current;
        _resolvingLocation = false;
      });
      widget.onDistrictChanged('');
      unawaited(_maybeAutoOpenPicker());
    } finally {
      _bootstrapping = false;
      if (mounted && _resolvingLocation) {
        setState(() => _resolvingLocation = false);
      }
    }
  }

  /// First open with no district (outside Obour, permission denied or unclear):
  /// show the «اختار الحي» picker once so browsing starts with a delivery area.
  Future<void> _maybeAutoOpenPicker() async {
    final prefs = await SharedPreferences.getInstance();
    final prompted = prefs.getBool(_pickerPromptedKey) ?? false;
    if (!mounted ||
        !shouldAutoOpenDistrictPicker(
          selectedDistrict: _selectedDistrict,
          alreadyPrompted: prompted,
        )) {
      return;
    }
    await prefs.setBool(_pickerPromptedKey, true);
    if (!mounted) return;
    await _openSheet();
  }

  Future<_DetectionAttempt> _tryDetectDistrict(List<String> districts) async {
    try {
      final serviceEnabled = await Geolocator.isLocationServiceEnabled();
      if (!serviceEnabled) {
        return const _DetectionAttempt(LocationOutcome.unavailable);
      }

      var permission = await Geolocator.checkPermission();
      if (permission == LocationPermission.denied) {
        permission = await Geolocator.requestPermission();
      }
      if (permission == LocationPermission.denied ||
          permission == LocationPermission.deniedForever) {
        return const _DetectionAttempt(LocationOutcome.unavailable);
      }

      final position = await Geolocator.getCurrentPosition(
        locationSettings: const LocationSettings(
          accuracy: LocationAccuracy.high,
          timeLimit: _gpsTimeout,
        ),
      );

      final detected =
          detectObourDistrict(position.latitude, position.longitude);
      final outcome =
          outcomeFromDetection(detected, knownDistricts: districts);
      if (outcome != LocationOutcome.inDistrict) {
        return _DetectionAttempt(outcome);
      }

      return _DetectionAttempt(
        outcome,
        _DetectedDistrict(
          name: detected.districtName!,
          latitude: position.latitude,
          longitude: position.longitude,
        ),
      );
    } catch (_) {
      return const _DetectionAttempt(LocationOutcome.unavailable);
    }
  }

  Future<String?> _reverseGeocodeStreet({
    required double latitude,
    required double longitude,
  }) async {
    try {
      await setLocaleIdentifier(_geocodingLocaleIdentifier());
      final placemarks = await placemarkFromCoordinates(latitude, longitude)
          .timeout(_geocodeTimeout);
      if (placemarks.isEmpty) return null;
      final mark = placemarks.first;
      return streetFromPlacemarkFields(
        street: mark.street,
        thoroughfare: mark.thoroughfare,
      );
    } catch (_) {
      return null;
    }
  }

  Future<void> _resolveStreet({
    required double latitude,
    required double longitude,
  }) async {
    final gen = ++_streetResolveGen;
    final street = await _reverseGeocodeStreet(
      latitude: latitude,
      longitude: longitude,
    );
    if (!mounted || gen != _streetResolveGen) return;
    if (_mode != _LocationMode.current) return;
    if (street == null || street.isEmpty) return;

    await _persist(
      selected: _selectedDistrict,
      current: _currentDistrict,
      mode: _LocationMode.current,
      street: street,
    );
  }

  Future<void> _persist({
    required String selected,
    required String current,
    required _LocationMode mode,
    String street = '',
    bool resolving = false,
  }) async {
    final streetToSave = mode == _LocationMode.other ? '' : street;
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(_selectedDistrictKey, selected);
    await prefs.setString(_currentDistrictKey, current);
    await prefs.setString(
      _locationModeKey,
      mode == _LocationMode.other ? 'other' : 'current',
    );
    await prefs.setString(_streetNameKey, streetToSave);
    if (!mounted) return;
    setState(() {
      _selectedDistrict = selected;
      _currentDistrict = current;
      _streetName = streetToSave;
      _mode = mode;
      _resolvingLocation = resolving;
    });
    widget.onDistrictChanged(selected);
  }

  Future<void> _applyFromSheet(
    String selected,
    String current,
    _LocationMode mode, {
    double? latitude,
    double? longitude,
    bool preserveStreet = false,
  }) async {
    final street = mode == _LocationMode.other
        ? ''
        : (preserveStreet ? _streetName : '');
    await _persist(
      selected: selected,
      current: current,
      mode: mode,
      street: street,
    );
    if (latitude != null &&
        longitude != null &&
        mode == _LocationMode.current) {
      unawaited(
        _resolveStreet(latitude: latitude, longitude: longitude),
      );
    }
  }

  Future<void> _openSheet() async {
    if (_resolvingLocation) return;
    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(28)),
      ),
      builder: (context) {
        return _DeliveryLocationSheet(
          selectedDistrict: _selectedDistrict,
          currentDistrict: _currentDistrict,
          mode: _mode,
          onApply: (selected, current, mode, {
            latitude,
            longitude,
            preserveStreet = false,
          }) async {
            Navigator.of(context).pop();
            await _applyFromSheet(
              selected,
              current,
              mode,
              latitude: latitude,
              longitude: longitude,
              preserveStreet: preserveStreet,
            );
          },
        );
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    final title = _resolvingLocation
        ? 'جاري تحديد موقعك...'
        : (_selectedDistrict.isEmpty
            ? pickDistrictLabel
            : formatDeliveryLocationTitle(
                district: _selectedDistrict,
                street: _mode == _LocationMode.current ? _streetName : null,
              ));

    return InkWell(
      onTap: _resolvingLocation ? null : _openSheet,
      borderRadius: BorderRadius.circular(16),
      child: Padding(
        padding: const EdgeInsets.symmetric(vertical: 4),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text(
              'التوصيل / الاستلام في',
              style: TextStyle(
                color: TakkaColors.muted,
                fontSize: 12,
              ),
            ),
            const SizedBox(height: 4),
            Row(
              children: [
                Expanded(
                  child: Text(
                    title,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                      fontSize: 22,
                      fontWeight: FontWeight.w800,
                      color: _resolvingLocation
                          ? TakkaColors.muted
                          : null,
                    ),
                  ),
                ),
                if (_resolvingLocation)
                  const SizedBox(
                    width: 18,
                    height: 18,
                    child: CircularProgressIndicator(strokeWidth: 2),
                  )
                else
                  const Icon(
                    Icons.keyboard_arrow_down_rounded,
                    color: TakkaColors.muted,
                  ),
              ],
            ),
            if (!_resolvingLocation &&
                shouldShowNotServed(_outcome, _selectedDistrict))
              const Text(
                notServedMessage,
                key: ValueKey('location-not-served'),
                style: TextStyle(
                  color: TakkaColors.secondary,
                  fontWeight: FontWeight.w700,
                ),
              )
            else
              const Text(
                obourCityName,
                style: TextStyle(color: TakkaColors.muted),
              ),
          ],
        ),
      ),
    );
  }
}

class _DeliveryLocationSheet extends StatefulWidget {
  const _DeliveryLocationSheet({
    required this.selectedDistrict,
    required this.currentDistrict,
    required this.mode,
    required this.onApply,
  });

  final String selectedDistrict;
  final String currentDistrict;
  final _LocationMode mode;
  final _ApplyLocation onApply;

  @override
  State<_DeliveryLocationSheet> createState() => _DeliveryLocationSheetState();
}

class _DeliveryLocationSheetState extends State<_DeliveryLocationSheet> {
  late _LocationMode _mode;
  late String _currentDistrict;
  late String _otherDistrict;
  var _pickingOther = false;
  var _pickingCurrent = false;
  List<String> _districts = defaultObourDistricts;
  var _loadingDistricts = true;
  var _detecting = false;
  String? _detectStatus;

  @override
  void initState() {
    super.initState();
    _mode = widget.mode;
    _currentDistrict = widget.currentDistrict;
    _otherDistrict = widget.mode == _LocationMode.other
        ? widget.selectedDistrict
        : '';
    if (_mode == _LocationMode.other && _otherDistrict.isEmpty) {
      _pickingOther = true;
    }
    if (_mode == _LocationMode.current && _currentDistrict.isEmpty) {
      _pickingCurrent = true;
    }
    _loadDistricts();
  }

  Future<void> _loadDistricts() async {
    final districts = await loadObourDistricts();
    if (!mounted) return;
    setState(() {
      _districts = districts;
      _loadingDistricts = false;
    });
  }

  void _selectCurrent() {
    if (_currentDistrict.isEmpty) {
      setState(() {
        _mode = _LocationMode.current;
        _pickingCurrent = true;
        _pickingOther = false;
      });
      return;
    }
    widget.onApply(
      _currentDistrict,
      _currentDistrict,
      _LocationMode.current,
      preserveStreet: true,
    );
  }

  void _openOtherPicker() {
    setState(() {
      _mode = _LocationMode.other;
      _pickingOther = true;
      _pickingCurrent = false;
      _detectStatus = null;
    });
  }

  void _pickDistrict(String district) {
    if (_pickingCurrent) {
      // Manual district pick — no GPS street.
      widget.onApply(district, district, _LocationMode.current);
      return;
    }
    widget.onApply(district, _currentDistrict, _LocationMode.other);
  }

  Future<void> _detectMyLocation() async {
    setState(() {
      _detecting = true;
      _detectStatus = null;
    });

    try {
      final serviceEnabled = await Geolocator.isLocationServiceEnabled();
      if (!serviceEnabled) {
        setState(() => _detectStatus = 'فعّل خدمة الموقع من إعدادات الجهاز.');
        return;
      }

      var permission = await Geolocator.checkPermission();
      if (permission == LocationPermission.denied) {
        permission = await Geolocator.requestPermission();
      }

      if (permission == LocationPermission.denied ||
          permission == LocationPermission.deniedForever) {
        setState(
          () => _detectStatus =
              'تعذر الحصول على إذن الموقع. اختر الحي يدويًا.',
        );
        return;
      }

      final position = await Geolocator.getCurrentPosition(
        locationSettings: const LocationSettings(
          accuracy: LocationAccuracy.high,
          timeLimit: Duration(seconds: 10),
        ),
      );

      final detected =
          detectObourDistrict(position.latitude, position.longitude);

      if (!mounted) return;

      switch (detected.status) {
        case ObourDetectStatus.district:
          final name = detected.districtName!;
          if (_districts.contains(name)) {
            widget.onApply(
              name,
              name,
              _LocationMode.current,
              latitude: position.latitude,
              longitude: position.longitude,
            );
            return;
          }
          setState(() {
            _pickingCurrent = true;
            _pickingOther = false;
            _detectStatus =
                'تم تحديد موقعك بالقرب من «$name». اختر الحي يدويًا.';
          });
        case ObourDetectStatus.cityOnly:
          setState(() {
            _pickingCurrent = true;
            _pickingOther = false;
            _detectStatus =
                'أنت داخل مدينة العبور، لكن الحي غير واضح. اختر الحي يدويًا.';
          });
        case ObourDetectStatus.outsideCity:
          setState(() {
            _pickingCurrent = true;
            _pickingOther = false;
            _detectStatus =
                'لسه مش بنوصل لمنطقتك. تقدر تتصفح عادي، واختار الحي لو التوصيل جوه العبور.';
          });
      }
    } catch (_) {
      if (mounted) {
        setState(() => _detectStatus = 'تعذر تحديد الموقع. اختر الحي يدويًا.');
      }
    } finally {
      if (mounted) {
        setState(() => _detecting = false);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final bottom = MediaQuery.paddingOf(context).bottom;

    return Padding(
      padding: EdgeInsets.fromLTRB(20, 12, 20, 20 + bottom),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              IconButton(
                onPressed: () => Navigator.of(context).pop(),
                icon: const Icon(Icons.close_rounded),
              ),
              const Expanded(
                child: Text(
                  'التوصيل / الاستلام في',
                  textAlign: TextAlign.center,
                  style: TextStyle(
                    fontSize: 18,
                    fontWeight: FontWeight.w800,
                  ),
                ),
              ),
              const SizedBox(width: 48),
            ],
          ),
          const SizedBox(height: 8),
          if (_pickingOther || _pickingCurrent) ...[
            Text(
              _pickingCurrent
                  ? 'حدّد حيّك الحالي'
                  : 'اختر حيًا آخر للتوصيل / الاستلام',
              style: const TextStyle(
                fontWeight: FontWeight.w700,
                fontSize: 15,
              ),
            ),
            if (_pickingCurrent) ...[
              const SizedBox(height: 12),
              _DetectLocationButton(
                detecting: _detecting,
                detectStatus: _detectStatus,
                onPressed: _detectMyLocation,
              ),
            ],
            const SizedBox(height: 12),
            if (_loadingDistricts)
              const Column(
                children: [
                  TakkaBone(height: 48, radius: 16),
                  SizedBox(height: 8),
                  TakkaBone(height: 48, radius: 16),
                  SizedBox(height: 8),
                  TakkaBone(height: 48, radius: 16),
                  SizedBox(height: 8),
                  TakkaBone(height: 48, radius: 16),
                ],
              )
            else
              ConstrainedBox(
                constraints: BoxConstraints(
                  maxHeight: MediaQuery.sizeOf(context).height * 0.45,
                ),
                child: ListView.separated(
                  shrinkWrap: true,
                  itemCount: _districts.length,
                  separatorBuilder: (_, _) => const SizedBox(height: 8),
                  itemBuilder: (context, index) {
                    final district = _districts[index];
                    final selected = _pickingCurrent
                        ? district == _currentDistrict
                        : district == _otherDistrict;
                    return _DistrictTile(
                      label: district,
                      selected: selected,
                      onTap: () => _pickDistrict(district),
                    );
                  },
                ),
              ),
            const SizedBox(height: 8),
            TextButton(
              onPressed: () {
                setState(() {
                  _pickingOther = false;
                  _pickingCurrent = false;
                  _detectStatus = null;
                });
              },
              child: const Text('رجوع'),
            ),
          ] else ...[
            _DetectLocationButton(
              detecting: _detecting,
              detectStatus: _detectStatus,
              onPressed: _detectMyLocation,
            ),
            const SizedBox(height: 12),
            _LocationOptionCard(
              title: 'التوصيل إلى موقع آخر',
              subtitle: 'اختر حيًا آخر من مدينة العبور',
              leading: Icons.location_on_outlined,
              trailing: Icons.chevron_left_rounded,
              selected: _mode == _LocationMode.other,
              onTap: _openOtherPicker,
            ),
            const SizedBox(height: 12),
            _LocationOptionCard(
              title: 'التوصيل إلى الموقع الحالي',
              subtitle: _currentDistrict.isEmpty
                  ? 'حدّد حيّك الحالي في مدينة العبور'
                  : '$_currentDistrict، $obourCityName',
              leading: Icons.my_location_rounded,
              trailing: Icons.check_circle_rounded,
              selected: _mode == _LocationMode.current &&
                  _currentDistrict.isNotEmpty,
              onTap: _selectCurrent,
            ),
          ],
        ],
      ),
    );
  }
}

class _DetectLocationButton extends StatelessWidget {
  const _DetectLocationButton({
    required this.detecting,
    required this.detectStatus,
    required this.onPressed,
  });

  final bool detecting;
  final String? detectStatus;
  final VoidCallback onPressed;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        OutlinedButton.icon(
          onPressed: detecting ? null : onPressed,
          style: OutlinedButton.styleFrom(
            foregroundColor: TakkaColors.ink,
            side: const BorderSide(color: TakkaColors.primary, width: 2),
            backgroundColor: const Color(0xFFFFF8F1),
            padding: const EdgeInsets.symmetric(vertical: 14, horizontal: 12),
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(16),
            ),
          ),
          icon: detecting
              ? const SizedBox(
                  width: 16,
                  height: 16,
                  child: CircularProgressIndicator(strokeWidth: 2),
                )
              : const Icon(Icons.gps_fixed_rounded),
          label: Text(
            detecting
                ? 'جارٍ تحديد موقعك...'
                : 'تحديد موقعي الحالي (GPS)',
            style: const TextStyle(fontWeight: FontWeight.w800),
          ),
        ),
        if (detectStatus != null) ...[
          const SizedBox(height: 8),
          Text(
            detectStatus!,
            style: const TextStyle(
              color: TakkaColors.muted,
              fontSize: 12,
              height: 1.45,
            ),
          ),
        ],
      ],
    );
  }
}

class _LocationOptionCard extends StatelessWidget {
  const _LocationOptionCard({
    required this.title,
    required this.subtitle,
    required this.leading,
    required this.trailing,
    required this.selected,
    required this.onTap,
  });

  final String title;
  final String subtitle;
  final IconData leading;
  final IconData trailing;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: Colors.white,
      borderRadius: BorderRadius.circular(18),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(18),
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 16),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(18),
            border: Border.all(
              color: selected ? TakkaColors.primary : TakkaColors.softLine,
              width: selected ? 2 : 1,
            ),
          ),
          child: Row(
            children: [
              // RTL: first child sits on the right (pin), last on the left (check).
              Container(
                width: 42,
                height: 42,
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  border: Border.all(color: TakkaColors.softLine),
                ),
                child: Icon(leading, color: TakkaColors.ink),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      title,
                      style: const TextStyle(
                        fontWeight: FontWeight.w800,
                        fontSize: 15,
                      ),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      subtitle,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(
                        color: TakkaColors.muted,
                        fontSize: 13,
                      ),
                    ),
                  ],
                ),
              ),
              const SizedBox(width: 10),
              Icon(
                trailing,
                color: selected ? TakkaColors.primary : TakkaColors.muted,
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _DistrictTile extends StatelessWidget {
  const _DistrictTile({
    required this.label,
    required this.selected,
    required this.onTap,
  });

  final String label;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: Colors.white,
      borderRadius: BorderRadius.circular(14),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(14),
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(14),
            border: Border.all(
              color: selected ? TakkaColors.primary : TakkaColors.softLine,
              width: selected ? 2 : 1,
            ),
          ),
          child: Row(
            children: [
              Expanded(
                child: Text(
                  label,
                  style: const TextStyle(fontWeight: FontWeight.w700),
                ),
              ),
              if (selected)
                const Icon(Icons.check_circle_rounded, color: TakkaColors.primary),
            ],
          ),
        ),
      ),
    );
  }
}
