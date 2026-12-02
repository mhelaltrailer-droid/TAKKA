import 'package:flutter/material.dart';

import '../../../core/links/external_link.dart';
import '../../../core/location/maps_links.dart';
import '../../../core/validation/phone.dart';

Uri? telUriFor(String? phone) {
  final local = normalizePhone(phone ?? '');
  if (local.isEmpty) return null;
  if (isValidPhone(local)) return Uri.parse('tel:+20${local.substring(1)}');
  return Uri.parse('tel:$local');
}

/// Call button (and an optional map button) used on the courier screens and the
/// customer's courier card. Opens the dialer / maps; never sends anything.
class CallAndMapButtons extends StatelessWidget {
  const CallAndMapButtons({
    super.key,
    this.phone,
    this.callLabel = 'اتصال',
    this.latitude,
    this.longitude,
  });

  final String? phone;
  final String callLabel;
  final double? latitude;
  final double? longitude;

  @override
  Widget build(BuildContext context) {
    final tel = telUriFor(phone);
    final hasPin = latitude != null && longitude != null;
    if (tel == null && !hasPin) return const SizedBox.shrink();
    return Row(
      children: [
        if (tel != null)
          Expanded(
            child: FilledButton.icon(
              onPressed: () => openExternalLink(
                context,
                tel,
                failureMessage: phoneLinkFailureMessage,
              ),
              icon: const Icon(Icons.call_outlined),
              label: Text(callLabel),
            ),
          ),
        if (tel != null && hasPin) const SizedBox(width: 10),
        if (hasPin)
          Expanded(
            child: OutlinedButton.icon(
              onPressed: () => openExternalLink(
                context,
                Uri.parse(googleMapsShareUrl(latitude!, longitude!)),
                failureMessage: mapsLinkFailureMessage,
              ),
              icon: const Icon(Icons.map_outlined),
              label: const Text('الخريطة'),
            ),
          ),
      ],
    );
  }
}
