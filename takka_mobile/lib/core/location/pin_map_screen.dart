import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:latlong2/latlong.dart';

import 'maps_links.dart';
import 'pin_zone.dart';

class DeliveryCoords {
  const DeliveryCoords({required this.latitude, required this.longitude});

  final double latitude;
  final double longitude;
}

/// Full-screen OpenStreetMap with one draggable pin (no API key needed).
/// Confirm is disabled while the pin is outside Obour. Pops [DeliveryCoords].
class ObourPinMapScreen extends StatefulWidget {
  const ObourPinMapScreen({
    super.key,
    required this.subject,
    required this.initialLatitude,
    required this.initialLongitude,
    this.gpsWasOutside = false,
  });

  final PinSubject subject;
  final double initialLatitude;
  final double initialLongitude;

  /// The phone GPS is outside Obour, so the pin starts on the district centre
  /// and the first message says so.
  final bool gpsWasOutside;

  @override
  State<ObourPinMapScreen> createState() => _ObourPinMapScreenState();
}

class _ObourPinMapScreenState extends State<ObourPinMapScreen> {
  final _mapController = MapController();
  late LatLng _pin;
  late bool _showGpsOutside;

  @override
  void initState() {
    super.initState();
    _pin = LatLng(widget.initialLatitude, widget.initialLongitude);
    _showGpsOutside = widget.gpsWasOutside;
  }

  void _setPin(LatLng next) {
    setState(() {
      _pin = next;
      _showGpsOutside = false;
    });
  }

  void _dragPin(DragUpdateDetails details) {
    final camera = _mapController.camera;
    final origin = camera.latLngToScreenOffset(_pin);
    _setPin(camera.screenOffsetToLatLng(origin + details.delta));
  }

  @override
  Widget build(BuildContext context) {
    final blocked = pinBlockedHint(
      widget.subject,
      _pin.latitude,
      _pin.longitude,
    );
    final message =
        blocked ??
        (_showGpsOutside
            ? pinGpsOutsideMessage(widget.subject)
            : pinConfirmMessage(widget.subject));
    final isKitchen = widget.subject == PinSubject.kitchen;

    return Scaffold(
      appBar: AppBar(title: Text(isKitchen ? 'موقع المطبخ' : 'موقع التوصيل')),
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 4),
            child: Text(
              message,
              key: const Key('pin_message'),
              style: TextStyle(
                color: blocked != null
                    ? const Color(0xFFC62828)
                    : Colors.amber.shade900,
                fontWeight: FontWeight.w700,
                height: 1.5,
              ),
            ),
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 0, 16, 0),
            child: Align(
              alignment: AlignmentDirectional.centerStart,
              child: Text(
                formatCoords(_pin.latitude, _pin.longitude),
                style: TextStyle(fontSize: 12, color: Colors.grey.shade700),
              ),
            ),
          ),
          Expanded(
            child: Padding(
              padding: const EdgeInsets.all(16),
              child: ClipRRect(
                borderRadius: BorderRadius.circular(16),
                child: FlutterMap(
                  mapController: _mapController,
                  options: MapOptions(
                    initialCenter: _pin,
                    initialZoom: 16,
                    onTap: (tapPosition, point) => _setPin(point),
                  ),
                  children: [
                    TileLayer(
                      urlTemplate:
                          'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
                      userAgentPackageName: 'com.takka.app',
                    ),
                    MarkerLayer(
                      markers: [
                        Marker(
                          point: _pin,
                          width: 64,
                          height: 64,
                          // The tip of the pin sits on the point.
                          alignment: Alignment.topCenter,
                          child: GestureDetector(
                            key: const Key('pin_marker'),
                            behavior: HitTestBehavior.opaque,
                            onPanUpdate: _dragPin,
                            child: Icon(
                              Icons.location_on,
                              color: blocked != null
                                  ? const Color(0xFFC62828)
                                  : const Color(0xFFE67E22),
                              size: 52,
                            ),
                          ),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
            ),
          ),
          SafeArea(
            child: Padding(
              padding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
              child: SizedBox(
                width: double.infinity,
                child: FilledButton(
                  key: const Key('pin_confirm'),
                  onPressed: blocked != null
                      ? null
                      : () => Navigator.of(context).pop(
                          DeliveryCoords(
                            latitude: _pin.latitude,
                            longitude: _pin.longitude,
                          ),
                        ),
                  child: const Text('تأكيد الموقع'),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
