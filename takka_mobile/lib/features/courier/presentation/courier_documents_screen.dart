import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';

import '../../../core/auth/session_token.dart';
import '../../../core/network/mobile_upload_service.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/ui/friendly_error.dart';
import '../data/courier_models.dart';
import '../data/courier_service.dart';

/// Courier photos. The selfie is camera only (front camera, no gallery); ID photos
/// open the rear camera first and the courier can pick from the gallery as a fallback.
/// Files go to the private bucket; only admins see them (5-minute signed link).
class CourierDocumentsScreen extends StatefulWidget {
  const CourierDocumentsScreen({
    super.key,
    required this.me,
  });

  final CourierMe me;

  @override
  State<CourierDocumentsScreen> createState() => _CourierDocumentsScreenState();
}

class _CourierDocumentsScreenState extends State<CourierDocumentsScreen> {
  final _service = const CourierService();
  final _uploads = MobileUploadService();
  late CourierMe _me = widget.me;
  CourierDocType? _busy;
  String? _error;

  Future<void> _capture(CourierDocType type, ImageSource source) async {
    setState(() {
      _busy = type;
      _error = null;
    });
    try {
      final jwt = await requireSessionJwt(context);
      final url = await _uploads.pickAndUploadImage(
        sessionToken: jwt,
        purpose: 'courierDocument',
        source: source,
        frontCamera: type == CourierDocType.selfie,
      );
      if (url == null) {
        if (mounted) setState(() => _busy = null);
        return;
      }
      await _service.attachDocument(sessionToken: jwt, type: type, fileUrl: url);
      final me = await _service.loadMe(sessionToken: jwt);
      if (!mounted) return;
      setState(() {
        _me = me;
        _busy = null;
      });
    } catch (error) {
      if (!mounted) return;
      setState(() {
        _busy = null;
        _error = friendlyErrorMessage(error);
      });
    }
  }

  Future<void> _chooseSource(CourierDocType type) async {
    if (type.cameraOnly) {
      await _capture(type, ImageSource.camera);
      return;
    }
    final source = await showModalBottomSheet<ImageSource>(
      context: context,
      builder: (sheetContext) => Directionality(
        textDirection: TextDirection.rtl,
        child: SafeArea(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              ListTile(
                leading: const Icon(Icons.photo_camera_outlined),
                title: const Text('صوّر بالكاميرا (الأفضل)'),
                onTap: () => Navigator.of(sheetContext).pop(ImageSource.camera),
              ),
              ListTile(
                leading: const Icon(Icons.photo_library_outlined),
                title: const Text('اختار من المعرض'),
                onTap: () => Navigator.of(sheetContext).pop(ImageSource.gallery),
              ),
            ],
          ),
        ),
      ),
    );
    if (source != null) await _capture(type, source);
  }

  List<CourierDocType> get _types => [
        CourierDocType.nationalIdFront,
        CourierDocType.nationalIdBack,
        CourierDocType.selfie,
        if (widget.me.vehicleNeedsLicense) CourierDocType.license,
        if (widget.me.vehicleNeedsLicense) CourierDocType.vehicle,
      ];

  @override
  Widget build(BuildContext context) {
    final missing = _me.missingRequired;
    return Directionality(
      textDirection: TextDirection.rtl,
      child: PopScope<bool>(
        canPop: false,
        onPopInvokedWithResult: (didPop, _) {
          if (!didPop) Navigator.of(context).pop(true);
        },
        child: Scaffold(
          appBar: AppBar(title: const Text('صور المستندات')),
          body: ListView(
            padding: const EdgeInsets.all(20),
            children: [
              Text(
                missing.isEmpty
                    ? 'كل الصور المطلوبة اترفعت. الأدمن هيراجعها.'
                    : 'محتاجين صورة البطاقة (وش وضهر) وسيلفي مباشر بالكاميرا. من غيرهم مش هتقدر تستلم أول طلب.',
                style: const TextStyle(height: 1.6, color: TakkaColors.muted),
              ),
              const SizedBox(height: 14),
              for (final type in _types)
                _DocumentTile(
                  type: type,
                  state: _me.documentOf(type),
                  busy: _busy == type,
                  disabled: _busy != null,
                  onTap: () => _chooseSource(type),
                ),
              if (_error != null) ...[
                const SizedBox(height: 8),
                Text(
                  _error!,
                  style: TextStyle(color: Theme.of(context).colorScheme.error),
                ),
              ],
              const SizedBox(height: 16),
              FilledButton(
                onPressed: _busy != null
                    ? null
                    : () => Navigator.of(context).pop(true),
                style: FilledButton.styleFrom(
                  padding: const EdgeInsets.symmetric(vertical: 16),
                ),
                child: const Text('تمام'),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _DocumentTile extends StatelessWidget {
  const _DocumentTile({
    required this.type,
    required this.state,
    required this.busy,
    required this.disabled,
    required this.onTap,
  });

  final CourierDocType type;
  final CourierDocumentState? state;
  final bool busy;
  final bool disabled;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final uploaded = state != null;
    final rejected = state?.rejected == true;
    final approved = state?.status == 'APPROVED';
    final color = rejected
        ? const Color(0xFFC62828)
        : uploaded
            ? const Color(0xFF2E7D32)
            : TakkaColors.muted;
    final subtitle = rejected
        ? 'اترفضت${(state?.reviewNotes ?? '').trim().isEmpty ? '' : ': ${state!.reviewNotes}'}. صوّرها تاني.'
        : approved
            ? 'تمت الموافقة'
            : uploaded
                ? 'اترفعت، قيد المراجعة'
                : type.cameraOnly
                    ? 'بالكاميرا الأمامية مباشرة'
                    : 'لسه ما اترفعتش';
    return Card(
      child: ListTile(
        leading: Icon(
          type == CourierDocType.selfie
              ? Icons.face_retouching_natural_rounded
              : Icons.badge_outlined,
          color: color,
        ),
        title: Text(
          type.label,
          style: const TextStyle(fontWeight: FontWeight.w700),
        ),
        subtitle: Text(subtitle, style: TextStyle(color: color)),
        trailing: busy
            ? const SizedBox(
                width: 22,
                height: 22,
                child: CircularProgressIndicator(strokeWidth: 2),
              )
            : Icon(
                uploaded && !rejected
                    ? Icons.check_circle_rounded
                    : Icons.photo_camera_outlined,
                color: color,
              ),
        onTap: disabled ? null : onTap,
      ),
    );
  }
}
