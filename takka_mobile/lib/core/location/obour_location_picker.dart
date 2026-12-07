import 'package:flutter/material.dart';
import 'package:geolocator/geolocator.dart';

import '../theme/app_theme.dart';
import 'obour_areas.dart';
import 'obour_geofence.dart';
import 'pin_map_screen.dart';
import 'pin_zone.dart';

class ObourLocationSelection {
  const ObourLocationSelection({
    required this.cityName,
    required this.regionName,
    this.latitude,
    this.longitude,
  });

  final String cityName;
  final String regionName;
  final double? latitude;
  final double? longitude;
}

class ObourLocationPicker extends StatefulWidget {
  const ObourLocationPicker({
    super.key,
    this.initialRegionName = '',
    this.initialLatitude,
    this.initialLongitude,
    required this.onChanged,
    this.showDetectButton = true,
    this.coordsRequired = false,
    this.subject = PinSubject.delivery,
  });

  final String initialRegionName;
  final double? initialLatitude;
  final double? initialLongitude;
  final ValueChanged<ObourLocationSelection> onChanged;
  final bool showDetectButton;
  final bool coordsRequired;

  /// Only changes the wording of the pin messages.
  final PinSubject subject;

  @override
  State<ObourLocationPicker> createState() => _ObourLocationPickerState();
}

class _ObourLocationPickerState extends State<ObourLocationPicker> {
  String? _regionName;
  double? _latitude;
  double? _longitude;
  String? _status;
  var _detecting = false;
  List<String> _districts = defaultObourDistricts;
  var _loadingDistricts = true;

  @override
  void initState() {
    super.initState();
    _regionName =
        widget.initialRegionName.isEmpty ? null : widget.initialRegionName;
    final startLat = widget.initialLatitude;
    final startLng = widget.initialLongitude;
    // A saved pin outside Obour is not trusted: the person must set it again.
    if (startLat != null &&
        startLng != null &&
        isInsideObour(startLat, startLng)) {
      _latitude = startLat;
      _longitude = startLng;
    }
    _loadDistricts();
  }

  Future<void> _loadDistricts() async {
    final districts = await loadObourDistricts();
    if (!mounted) return;
    setState(() {
      _districts = districts;
      _loadingDistricts = false;
      if (_regionName != null && !_districts.contains(_regionName)) {
        _regionName = null;
      }
    });
  }

  void _emit() {
    widget.onChanged(
      ObourLocationSelection(
        cityName: obourCityName,
        regionName: _regionName ?? '',
        latitude: _latitude,
        longitude: _longitude,
      ),
    );
  }

  /// Opens the pin map. Returns without changes if the person backs out.
  Future<void> _openMap({
    required double latitude,
    required double longitude,
    bool gpsWasOutside = false,
  }) async {
    final result = await Navigator.of(context).push<DeliveryCoords>(
      MaterialPageRoute(
        builder: (_) => ObourPinMapScreen(
          subject: widget.subject,
          initialLatitude: latitude,
          initialLongitude: longitude,
          gpsWasOutside: gpsWasOutside,
        ),
      ),
    );
    if (result == null || !mounted) return;

    final detected = detectObourDistrict(result.latitude, result.longitude);
    setState(() {
      _latitude = result.latitude;
      _longitude = result.longitude;
      _status = null;
      final name = detected.districtName;
      if (detected.status == ObourDetectStatus.district &&
          name != null &&
          _districts.contains(name)) {
        _regionName = name;
      }
    });
    _emit();
  }

  /// «اختار على الخريطة» — needs no GPS or permission.
  Future<void> _chooseOnMap() {
    final lat = _latitude;
    final lng = _longitude;
    if (lat != null && lng != null) {
      return _openMap(latitude: lat, longitude: lng);
    }
    final center = pinStartCenter(_regionName);
    return _openMap(latitude: center.lat, longitude: center.lng);
  }

  Future<void> _detectLocation() async {
    setState(() {
      _detecting = true;
      _status = null;
    });

    try {
      final serviceEnabled = await Geolocator.isLocationServiceEnabled();
      if (!serviceEnabled) {
        setState(() => _status =
            'خدمة الموقع مقفولة. فعّلها أو اضغط «اختار على الخريطة».');
        return;
      }

      var permission = await Geolocator.checkPermission();
      if (permission == LocationPermission.denied) {
        permission = await Geolocator.requestPermission();
      }

      if (permission == LocationPermission.denied ||
          permission == LocationPermission.deniedForever) {
        setState(() => _status =
            'مفيش إذن للموقع. اضغط «اختار على الخريطة» وحدّد المكان بنفسك.');
        return;
      }

      final position = await Geolocator.getCurrentPosition(
        locationSettings: const LocationSettings(
          accuracy: LocationAccuracy.high,
        ),
      );

      if (!mounted) return;
      if (isInsideObour(position.latitude, position.longitude)) {
        await _openMap(
          latitude: position.latitude,
          longitude: position.longitude,
        );
      } else {
        final center = pinStartCenter(_regionName);
        await _openMap(
          latitude: center.lat,
          longitude: center.lng,
          gpsWasOutside: true,
        );
      }
    } catch (_) {
      if (mounted) {
        setState(() => _status =
            'تعذر تحديد موقعك. اضغط «اختار على الخريطة» وحدّد المكان بنفسك.');
      }
    } finally {
      if (mounted) {
        setState(() => _detecting = false);
      }
    }
  }

  Widget _buildPinSection() {
    final lat = _latitude;
    final lng = _longitude;
    final confirmed = lat != null && lng != null;
    if (confirmed) {
      return Container(
        padding: const EdgeInsets.fromLTRB(14, 10, 8, 10),
        decoration: BoxDecoration(
          color: const Color(0xFFE8F5E9),
          borderRadius: BorderRadius.circular(14),
        ),
        child: Row(
          children: [
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text(
                    '✓ اتحدد الموقع',
                    key: Key('pin_confirmed'),
                    style: TextStyle(
                      color: Color(0xFF2E7D32),
                      fontWeight: FontWeight.w800,
                    ),
                  ),
                  const SizedBox(height: 2),
                  Text(
                    '${lat.toStringAsFixed(5)}, ${lng.toStringAsFixed(5)}',
                    style: const TextStyle(
                      color: Color(0xFF2E7D32),
                      fontSize: 12,
                    ),
                  ),
                ],
              ),
            ),
            TextButton(
              key: const Key('pin_edit'),
              onPressed: _chooseOnMap,
              child: const Text('تعديل'),
            ),
          ],
        ),
      );
    }

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (widget.showDetectButton)
          OutlinedButton.icon(
            key: const Key('pin_detect'),
            onPressed: _detecting ? null : _detectLocation,
            icon: _detecting
                ? const SizedBox(
                    width: 16,
                    height: 16,
                    child: CircularProgressIndicator(strokeWidth: 2),
                  )
                : const Icon(Icons.my_location_rounded),
            label: Text(
              _detecting ? 'جارٍ تحديد الموقع...' : 'تحديد موقعي الحالي',
            ),
          ),
        if (widget.showDetectButton) const SizedBox(height: 8),
        OutlinedButton.icon(
          key: const Key('pin_choose_on_map'),
          onPressed: _detecting ? null : _chooseOnMap,
          icon: const Icon(Icons.map_outlined),
          label: const Text('اختار على الخريطة'),
        ),
        if (widget.coordsRequired) ...[
          const SizedBox(height: 8),
          const Text(
            'مطلوب لتحديد موقع المطبخ على الخريطة للعملاء.',
            style: TextStyle(color: Color(0xFF92400E), height: 1.45),
          ),
        ],
        if (_status != null) ...[
          const SizedBox(height: 8),
          Text(
            _status!,
            style: const TextStyle(color: TakkaColors.muted, height: 1.5),
          ),
        ],
      ],
    );
  }

  @override
  Widget build(BuildContext context) {
    final selected = _regionName != null && _districts.contains(_regionName)
        ? _regionName
        : null;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Text(
          'المدينة',
          style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                fontWeight: FontWeight.w700,
              ),
        ),
        const SizedBox(height: 8),
        InputDecorator(
          decoration: const InputDecoration(),
          child: Text(
            obourCityName,
            style: const TextStyle(fontWeight: FontWeight.w600),
          ),
        ),
        const SizedBox(height: 14),
        Text(
          'الحي / المنطقة',
          style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                fontWeight: FontWeight.w700,
              ),
        ),
        const SizedBox(height: 8),
        if (_loadingDistricts)
          const Padding(
            padding: EdgeInsets.symmetric(vertical: 12),
            child: Center(child: CircularProgressIndicator(strokeWidth: 2)),
          )
        else
          DropdownButtonFormField<String>(
            initialValue: selected,
            decoration: const InputDecoration(hintText: 'اختر الحي'),
            items: _districts
                .map(
                  (district) => DropdownMenuItem(
                    value: district,
                    child: Text(district),
                  ),
                )
                .toList(),
            onChanged: (value) {
              setState(() => _regionName = value);
              _emit();
            },
            validator: (value) {
              if (value == null || value.isEmpty) {
                return 'اختر الحي';
              }
              return null;
            },
          ),
        const SizedBox(height: 12),
        _buildPinSection(),
      ],
    );
  }
}
