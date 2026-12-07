import 'dart:convert';

import 'package:clerk_flutter/clerk_flutter.dart';
import 'package:flutter/material.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../../../core/kitchen/kitchen_onboarding_copy.dart';
import '../../../core/location/obour_areas.dart';
import '../../../core/location/obour_location_picker.dart';
import '../../../core/location/pin_zone.dart';
import '../../../core/network/mobile_upload_service.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/ui/friendly_error.dart';
import '../../../core/ui/takka_skeletons.dart';
import '../data/kitchen_management_service.dart';

class KitchenOnboardingScreen extends StatefulWidget {
  const KitchenOnboardingScreen({
    super.key,
    this.onCompleted,
    this.embeddedAsRoot = false,
  });

  /// Called after a successful submit (after the success dialog closes).
  final VoidCallback? onCompleted;

  /// When true, do not pop the onboarding route (it is the signed-in root).
  final bool embeddedAsRoot;

  @override
  State<KitchenOnboardingScreen> createState() =>
      _KitchenOnboardingScreenState();
}

class _KitchenOnboardingScreenState extends State<KitchenOnboardingScreen> {
  final _service = const KitchenManagementService();
  final _uploadService = MobileUploadService();
  final _formKey = GlobalKey<FormState>();
  final _kitchenNameController = TextEditingController();
  final _descriptionController = TextEditingController();
  final _phoneController = TextEditingController();
  final _addressController = TextEditingController();
  final _logoController = TextEditingController();
  final _coverController = TextEditingController();
  final _instapayHandleController = TextEditingController();
  final _instapayLinkController = TextEditingController();
  final _nationalIdController = TextEditingController();

  ObourLocationSelection _location = const ObourLocationSelection(
    cityName: obourCityName,
    regionName: '',
  );
  bool _isSaving = false;
  bool _isLoading = true;
  bool _showWizard = false;
  int _step = 1;
  String? _approvalStatus;
  String? _rejectionReason;
  bool _hasServerProfile = false;
  String? _uploadingPurpose;
  bool _locationDirty = false;
  bool _savingLocation = false;

  bool _isHttpImageUrl(String? value) {
    final v = value?.trim() ?? '';
    return v.startsWith('http://') || v.startsWith('https://');
  }

  String _sanitizedImageUrl(String? value) =>
      _isHttpImageUrl(value) ? value!.trim() : '';

  String _imageStatusLabel(String url) =>
      _isHttpImageUrl(url) ? 'تم الرفع' : 'غير مرفوع';

  @override
  void initState() {
    super.initState();
    _loadExisting();
  }

  @override
  void dispose() {
    _kitchenNameController.dispose();
    _descriptionController.dispose();
    _phoneController.dispose();
    _addressController.dispose();
    _logoController.dispose();
    _coverController.dispose();
    _instapayHandleController.dispose();
    _instapayLinkController.dispose();
    _nationalIdController.dispose();
    super.dispose();
  }

  Future<void> _loadExisting() async {
    try {
      final authState = ClerkAuth.of(context, listen: false);
      final token = await authState.sessionToken();
      final profile = await _service.loadProfile(sessionToken: token.jwt);

      if (!mounted) {
        return;
      }

      if (profile == null) {
        await _loadDraft();
        setState(() {
          _hasServerProfile = false;
          _showWizard = true;
          _isLoading = false;
        });
        return;
      }

      _applyProfile(profile);
      final status = profile.approvalStatus;

      setState(() {
        _hasServerProfile = true;
        _approvalStatus = status;
        _rejectionReason = profile.rejectionReason;
        // PENDING / APPROVED / REJECTED → status gate; wizard opens after
        // reject via «عدّل وأعد الإرسال», or immediately if no kitchen.
        _showWizard = false;
        _isLoading = false;
      });
    } catch (_) {
      if (!mounted) {
        return;
      }
      await _loadDraft();
      setState(() {
        _showWizard = true;
        _isLoading = false;
      });
    }
  }

  void _applyProfile(KitchenProfileData profile) {
    _kitchenNameController.text = profile.kitchenName;
    _descriptionController.text = profile.description ?? '';
    _phoneController.text = profile.phoneNumber;
    _addressController.text = profile.addressLine;
    _logoController.text = _sanitizedImageUrl(profile.logoUrl);
    _coverController.text = _sanitizedImageUrl(profile.coverImageUrl);
    _instapayHandleController.text = profile.instapayHandle ?? '';
    _instapayLinkController.text = profile.instapayLink ?? '';
    _nationalIdController.text = _sanitizedImageUrl(profile.nationalIdImageUrl);
    _location = ObourLocationSelection(
      cityName: obourCityName,
      regionName: profile.regionName,
      latitude: profile.latitude,
      longitude: profile.longitude,
    );
  }

  Future<void> _loadDraft({bool mergeWithProfile = false}) async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final raw = prefs.getString(kitchenOnboardingDraftKey);
      if (raw == null || raw.isEmpty) {
        return;
      }
      final data = jsonDecode(raw) as Map<String, dynamic>;
      void apply(TextEditingController c, String key, {bool image = false}) {
        final value = data[key]?.toString();
        if (value == null) {
          return;
        }
        if (!mergeWithProfile || c.text.trim().isEmpty) {
          c.text = image ? _sanitizedImageUrl(value) : value;
        }
      }

      apply(_kitchenNameController, 'kitchenName');
      apply(_descriptionController, 'description');
      apply(_phoneController, 'phoneNumber');
      apply(_addressController, 'addressLine');
      apply(_logoController, 'logoUrl', image: true);
      apply(_coverController, 'coverImageUrl', image: true);
      apply(_instapayHandleController, 'instapayHandle');
      apply(_instapayLinkController, 'instapayLink');
      apply(_nationalIdController, 'nationalIdImageUrl', image: true);

      final region = data['regionName']?.toString();
      if (region != null &&
          region.isNotEmpty &&
          (!mergeWithProfile || _location.regionName.isEmpty)) {
        _location = ObourLocationSelection(
          cityName: obourCityName,
          regionName: region,
          latitude: (data['latitude'] as num?)?.toDouble() ?? _location.latitude,
          longitude:
              (data['longitude'] as num?)?.toDouble() ?? _location.longitude,
        );
      } else if (data['latitude'] != null || data['longitude'] != null) {
        _location = ObourLocationSelection(
          cityName: obourCityName,
          regionName: _location.regionName,
          latitude: (data['latitude'] as num?)?.toDouble(),
          longitude: (data['longitude'] as num?)?.toDouble(),
        );
      }

      final step = data['step'];
      if (step is int && step >= 1 && step <= 4) {
        _step = step;
      }
    } catch (_) {
      // Ignore corrupt drafts.
    }
  }

  Future<void> _saveDraft({bool showSnack = false}) async {
    final prefs = await SharedPreferences.getInstance();
    final payload = <String, dynamic>{
      'step': _step,
      'kitchenName': _kitchenNameController.text.trim(),
      'description': _descriptionController.text.trim(),
      'phoneNumber': _phoneController.text.trim(),
      'addressLine': _addressController.text.trim(),
      'regionName': _location.regionName,
      'latitude': _location.latitude,
      'longitude': _location.longitude,
      'logoUrl': _sanitizedImageUrl(_logoController.text),
      'coverImageUrl': _sanitizedImageUrl(_coverController.text),
      'instapayHandle': _instapayHandleController.text.trim(),
      'instapayLink': _instapayLinkController.text.trim(),
      'nationalIdImageUrl': _sanitizedImageUrl(_nationalIdController.text),
    };
    await prefs.setString(kitchenOnboardingDraftKey, jsonEncode(payload));
    if (showSnack && mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('تم حفظ المسودة')),
      );
    }
  }

  Future<void> _clearDraft() async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove(kitchenOnboardingDraftKey);
  }

  Future<void> _openWizardAfterReject() async {
    await _loadDraft(mergeWithProfile: true);
    if (!mounted) {
      return;
    }
    setState(() {
      _showWizard = true;
      _step = 1;
    });
  }

  Future<void> _goToStep(int next) async {
    await _saveDraft();
    if (!mounted) {
      return;
    }
    setState(() => _step = next.clamp(1, 4));
  }

  bool _hasValidKitchenCoords() {
    final lat = _location.latitude;
    final lng = _location.longitude;
    return lat != null &&
        lng != null &&
        lat >= -90 &&
        lat <= 90 &&
        lng >= -180 &&
        lng <= 180 &&
        isInsideObour(lat, lng);
  }

  /// Hint when the saved/drafted pin is outside Obour (null when fine/absent).
  String? get _pinBlocked => pinBlockedHint(
        PinSubject.kitchen,
        _location.latitude,
        _location.longitude,
      );

  bool _validateCurrentStep() {
    if (_step == 1) {
      if (_kitchenNameController.text.trim().isEmpty ||
          _phoneController.text.trim().isEmpty ||
          _addressController.text.trim().isEmpty) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('يرجى استكمال الحقول المطلوبة')),
        );
        return false;
      }
      final locationError = assertObourLocation(
        _location.cityName,
        _location.regionName,
      );
      if (locationError != null) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(locationError)),
        );
        return false;
      }
      if (!_hasValidKitchenCoords()) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(_pinBlocked ?? kitchenCoordsRequired)),
        );
        return false;
      }
    }
    return true;
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text(kitchenOnboardingScreenTitle),
      ),
      body: _isLoading
          ? const FormScreenSkeleton()
          : (!_showWizard && _hasServerProfile)
              ? _buildStatusGate()
              : Form(
                  key: _formKey,
                  child: Column(
                    children: [
                      _buildProgress(),
                      // Fixed header under the progress bar so the title is
                      // never drawn or scrolled under it.
                      Padding(
                        padding: const EdgeInsets.fromLTRB(20, 18, 20, 4),
                        child: Align(
                          alignment: AlignmentDirectional.centerStart,
                          child: Text(
                            kitchenOnboardingSteps[_step - 1].title,
                            style: Theme.of(context)
                                .textTheme
                                .titleLarge
                                ?.copyWith(
                                  fontWeight: FontWeight.w800,
                                  height: 1.6,
                                ),
                          ),
                        ),
                      ),
                      Expanded(
                        child: ListView(
                          padding: const EdgeInsets.fromLTRB(20, 12, 20, 20),
                          children: [
                            if (_step == 1) ..._buildStep1(),
                            if (_step == 2) ..._buildStep2(),
                            if (_step == 3) ..._buildStep3(),
                            if (_step == 4) ..._buildStep4(),
                          ],
                        ),
                      ),
                      _buildBottomBar(),
                    ],
                  ),
                ),
    );
  }

  Widget _buildStatusGate() {
    final status = _approvalStatus;
    final card = _buildStatusCard(status);
    if (status == 'PENDING' || status == 'APPROVED') {
      return ListView(
        children: [
          card,
          _buildLocationEditCard(),
        ],
      );
    }
    return card;
  }

  /// Lets a registered kitchen move its pin without re-submitting for review.
  Widget _buildLocationEditCard() {
    final canSave = _locationDirty &&
        !_savingLocation &&
        _hasValidKitchenCoords() &&
        _location.regionName.isNotEmpty;

    return Padding(
      padding: const EdgeInsets.fromLTRB(20, 0, 20, 24),
      child: Card(
        child: Padding(
          padding: const EdgeInsets.all(20),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(
                'موقع المطبخ',
                style: Theme.of(context).textTheme.titleMedium?.copyWith(
                      fontWeight: FontWeight.w800,
                    ),
              ),
              const SizedBox(height: 6),
              Text(
                'لو الدبوس مش على مكان مطبخك بالظبط، عدّله من هنا. تعديل الموقع مش بيرجّع المطبخ للمراجعة.',
                style: Theme.of(context).textTheme.bodySmall?.copyWith(
                      color: TakkaColors.muted,
                      height: 1.5,
                    ),
              ),
              const SizedBox(height: 12),
              ObourLocationPicker(
                initialRegionName: _location.regionName,
                initialLatitude: _location.latitude,
                initialLongitude: _location.longitude,
                coordsRequired: true,
                subject: PinSubject.kitchen,
                onChanged: (selection) {
                  setState(() {
                    _location = selection;
                    _locationDirty = true;
                  });
                },
              ),
              const SizedBox(height: 12),
              FilledButton(
                key: const Key('kitchen_location_save'),
                onPressed: canSave ? _saveLocation : null,
                child: _savingLocation
                    ? const SizedBox(
                        width: 18,
                        height: 18,
                        child: CircularProgressIndicator(strokeWidth: 2),
                      )
                    : const Text('حفظ الموقع'),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Future<void> _saveLocation() async {
    final lat = _location.latitude;
    final lng = _location.longitude;
    if (lat == null || lng == null) {
      return;
    }
    setState(() => _savingLocation = true);
    try {
      final authState = ClerkAuth.of(context, listen: false);
      final token = await authState.sessionToken();
      await _service.updateLocation(
        sessionToken: token.jwt,
        regionName: _location.regionName,
        latitude: lat,
        longitude: lng,
      );
      if (!mounted) return;
      setState(() => _locationDirty = false);
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('تم حفظ موقع المطبخ')),
      );
    } catch (error) {
      if (!mounted) return;
      showFriendlyError(context, error: error);
    } finally {
      if (mounted) {
        setState(() => _savingLocation = false);
      }
    }
  }

  Widget _buildStatusCard(String? status) {
    if (status == 'PENDING') {
      return _statusCard(
        color: const Color(0xFFFFF8E1),
        title: kitchenStatusPending,
        body: kitchenStatusPendingBody,
        actions: [
          FilledButton(
            onPressed: () => Navigator.of(context).pop(),
            child: const Text(kitchenOnboardingReturn),
          ),
        ],
      );
    }
    if (status == 'APPROVED') {
      return _statusCard(
        color: const Color(0xFFE8F5E9),
        title: kitchenStatusApproved,
        body: kitchenStatusApprovedBody,
        actions: [
          FilledButton(
            onPressed: () => Navigator.of(context).pop(),
            child: const Text(kitchenOnboardingReturn),
          ),
        ],
      );
    }
    // REJECTED
    return _statusCard(
      color: const Color(0xFFFFEBEE),
      title: kitchenStatusRejected,
      body: (_rejectionReason?.isNotEmpty ?? false)
          ? 'سبب الرفض: $_rejectionReason'
          : 'تم رفض اعتماد المطبخ. عدّل البيانات وأعد الإرسال.',
      titleColor: const Color(0xFFC62828),
      actions: [
        FilledButton(
          onPressed: _openWizardAfterReject,
          child: const Text(kitchenOnboardingEditResubmit),
        ),
      ],
    );
  }

  Widget _statusCard({
    required Color color,
    required String title,
    required String body,
    required List<Widget> actions,
    Color? titleColor,
  }) {
    return Padding(
      padding: const EdgeInsets.all(20),
      child: Card(
        color: color,
        child: Padding(
          padding: const EdgeInsets.all(20),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(
                title,
                textAlign: TextAlign.center,
                style: TextStyle(
                  fontSize: 22,
                  fontWeight: FontWeight.w800,
                  color: titleColor ?? TakkaColors.ink,
                ),
              ),
              const SizedBox(height: 12),
              Text(
                body,
                textAlign: TextAlign.center,
                style: const TextStyle(height: 1.6, fontSize: 15),
              ),
              const SizedBox(height: 20),
              ...actions,
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildProgress() {
    return Padding(
      padding: const EdgeInsets.fromLTRB(20, 16, 20, 0),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(
            '$_step / 4',
            textAlign: TextAlign.center,
            style: const TextStyle(
              fontWeight: FontWeight.w700,
              color: TakkaColors.muted,
            ),
          ),
          const SizedBox(height: 8),
          ClipRRect(
            borderRadius: BorderRadius.circular(999),
            child: LinearProgressIndicator(
              value: _step / 4,
              minHeight: 8,
              backgroundColor: TakkaColors.softLine,
              color: TakkaColors.primary,
            ),
          ),
        ],
      ),
    );
  }

  List<Widget> _buildStep1() {
    return [
      _field(_kitchenNameController, 'اسم المطبخ', required: true),
      _field(_descriptionController, 'الوصف', maxLines: 3),
      _field(_phoneController, 'رقم الهاتف', required: true),
      Padding(
        padding: const EdgeInsets.only(bottom: 12),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text(
              'موقع المطبخ (إلزامي — يظهر للعملاء على الخريطة)',
              style: Theme.of(context).textTheme.titleMedium?.copyWith(
                    fontWeight: FontWeight.w800,
                  ),
            ),
            const SizedBox(height: 6),
            Text(
              kitchenLocationHint,
              style: Theme.of(context).textTheme.bodySmall?.copyWith(
                    color: TakkaColors.muted,
                    height: 1.5,
                  ),
            ),
            const SizedBox(height: 12),
            ObourLocationPicker(
              initialRegionName: _location.regionName,
              initialLatitude: _location.latitude,
              initialLongitude: _location.longitude,
              coordsRequired: true,
              subject: PinSubject.kitchen,
              onChanged: (selection) {
                setState(() => _location = selection);
                _saveDraft();
              },
            ),
          ],
        ),
      ),
      _field(_addressController, 'العنوان', maxLines: 2, required: true),
    ];
  }

  List<Widget> _buildStep2() {
    return [
      _imageField(
        _logoController,
        'لوجو المطبخ',
        'kitchenLogo',
        kitchenUploadCriteriaLogo,
      ),
      _imageField(
        _coverController,
        'صورة الغلاف',
        'kitchenCover',
        kitchenUploadCriteriaCover,
      ),
    ];
  }

  List<Widget> _buildStep3() {
    return [
      _field(_instapayHandleController, 'معرّف InstaPay'),
      _field(_instapayLinkController, 'رابط الدفع'),
      _imageField(
        _nationalIdController,
        'صورة البطاقة الشخصية',
        'kitchenDocument',
        kitchenUploadCriteriaNationalId,
      ),
    ];
  }

  List<Widget> _buildStep4() {
    return [
      _summaryRow('اسم المطبخ', _kitchenNameController.text),
      _summaryRow('الوصف', _descriptionController.text),
      _summaryRow('رقم الهاتف', _phoneController.text),
      _summaryRow('الحي', _location.regionName),
      _summaryRow('العنوان', _addressController.text),
      _summaryRow('اللوجو', _imageStatusLabel(_logoController.text)),
      _summaryRow('الغلاف', _imageStatusLabel(_coverController.text)),
      _summaryRow('معرّف InstaPay', _instapayHandleController.text),
      _summaryRow('رابط الدفع', _instapayLinkController.text),
      _summaryRow(
        'صورة البطاقة',
        _imageStatusLabel(_nationalIdController.text),
      ),
    ];
  }

  Widget _summaryRow(String label, String value) {
    final display = value.trim().isEmpty ? '—' : value.trim();
    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(
            label,
            style: const TextStyle(
              fontWeight: FontWeight.w700,
              color: TakkaColors.muted,
              fontSize: 13,
            ),
          ),
          const SizedBox(height: 4),
          Text(
            display,
            style: const TextStyle(height: 1.45, fontSize: 15),
          ),
          const Divider(height: 20),
        ],
      ),
    );
  }

  Widget _buildBottomBar() {
    return SafeArea(
      child: Padding(
        padding: const EdgeInsets.fromLTRB(20, 8, 20, 16),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            OutlinedButton(
              onPressed: _isSaving ? null : () => _saveDraft(showSnack: true),
              child: const Text(kitchenOnboardingSaveDraft),
            ),
            const SizedBox(height: 8),
            Row(
              children: [
                if (_step > 1)
                  Expanded(
                    child: OutlinedButton(
                      onPressed: _isSaving
                          ? null
                          : () => _goToStep(_step - 1),
                      child: const Text(kitchenOnboardingBack),
                    ),
                  ),
                if (_step > 1) const SizedBox(width: 10),
                Expanded(
                  flex: 2,
                  child: FilledButton(
                    onPressed: _isSaving
                        ? null
                        : () async {
                            if (_step < 4) {
                              if (!_validateCurrentStep()) {
                                return;
                              }
                              await _goToStep(_step + 1);
                              return;
                            }
                            await _save();
                          },
                    child: _isSaving
                        ? const SizedBox(
                            width: 18,
                            height: 18,
                            child: CircularProgressIndicator(strokeWidth: 2),
                          )
                        : Text(
                            _step < 4
                                ? kitchenOnboardingNext
                                : kitchenOnboardingSubmit,
                          ),
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }

  Widget _field(
    TextEditingController controller,
    String label, {
    int maxLines = 1,
    bool required = false,
  }) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: Focus(
        onFocusChange: (hasFocus) {
          if (!hasFocus) {
            _saveDraft();
          }
        },
        child: TextFormField(
          controller: controller,
          maxLines: maxLines,
          onTapOutside: (_) => _saveDraft(),
          validator: (value) {
            if (required && (value == null || value.trim().isEmpty)) {
              return 'هذا الحقل مطلوب';
            }
            return null;
          },
          decoration: InputDecoration(labelText: label),
        ),
      ),
    );
  }

  Widget _imageField(
    TextEditingController controller,
    String label,
    String purpose,
    String criteria,
  ) {
    final url = _sanitizedImageUrl(controller.text);
    final isUploading = _uploadingPurpose == purpose;

    return Padding(
      padding: const EdgeInsets.only(bottom: 16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(
            label,
            style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 15),
          ),
          const SizedBox(height: 8),
          Container(
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(
              color: const Color(0xFFFFFCF8),
              borderRadius: BorderRadius.circular(18),
              border: Border.all(
                color: TakkaColors.softLine,
                style: BorderStyle.solid,
              ),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                if (url.isNotEmpty) ...[
                  ClipRRect(
                    borderRadius: BorderRadius.circular(14),
                    child: AspectRatio(
                      aspectRatio: purpose == 'kitchenCover' ? 16 / 9 : 1,
                      child: Image.network(
                        url,
                        fit: BoxFit.cover,
                        errorBuilder: (_, _, _) => Container(
                          color: Colors.black12,
                          alignment: Alignment.center,
                          child: const Text('تعذر عرض الصورة'),
                        ),
                      ),
                    ),
                  ),
                  const SizedBox(height: 10),
                  Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 12,
                      vertical: 8,
                    ),
                    decoration: BoxDecoration(
                      color: const Color(0xFFE8F5E9),
                      borderRadius: BorderRadius.circular(12),
                    ),
                    child: const Text(
                      'تم رفع الصورة بنجاح وسيتم حفظها مع النموذج.',
                      style: TextStyle(
                        color: Color(0xFF2E7D32),
                        fontSize: 12,
                        height: 1.4,
                      ),
                    ),
                  ),
                  const SizedBox(height: 10),
                ] else ...[
                  Container(
                    padding: const EdgeInsets.symmetric(vertical: 28),
                    decoration: BoxDecoration(
                      color: Colors.white,
                      borderRadius: BorderRadius.circular(14),
                      border: Border.all(color: TakkaColors.softLine),
                    ),
                    child: const Column(
                      children: [
                        Icon(
                          Icons.add_photo_alternate_outlined,
                          size: 36,
                          color: TakkaColors.muted,
                        ),
                        SizedBox(height: 8),
                        Text(
                          'لم يتم اختيار صورة بعد',
                          style: TextStyle(color: TakkaColors.muted),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 10),
                ],
                FilledButton.icon(
                  onPressed: isUploading || _isSaving
                      ? null
                      : () => _uploadImage(controller, purpose),
                  icon: isUploading
                      ? const SizedBox(
                          width: 18,
                          height: 18,
                          child: CircularProgressIndicator(strokeWidth: 2),
                        )
                      : const Icon(Icons.photo_library_outlined),
                  label: Text(
                    isUploading
                        ? 'جارٍ الرفع...'
                        : url.isNotEmpty
                            ? 'استبدال الصورة'
                            : 'اختيار ورفع صورة',
                  ),
                ),
                if (url.isNotEmpty) ...[
                  const SizedBox(height: 8),
                  TextButton(
                    onPressed: isUploading || _isSaving
                        ? null
                        : () {
                            controller.clear();
                            setState(() {});
                            _saveDraft();
                          },
                    child: const Text('إزالة الصورة'),
                  ),
                ],
                const SizedBox(height: 8),
                Text(
                  criteria,
                  style: Theme.of(context).textTheme.bodySmall?.copyWith(
                        color: TakkaColors.muted,
                        height: 1.5,
                      ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Future<void> _save() async {
    if (!_formKey.currentState!.validate()) {
      return;
    }

    final locationError = assertObourLocation(
      _location.cityName,
      _location.regionName,
    );
    if (locationError != null) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(locationError)),
      );
      return;
    }

    if (!_hasValidKitchenCoords()) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(_pinBlocked ?? kitchenCoordsRequired)),
      );
      return;
    }

    setState(() => _isSaving = true);

    try {
      final authState = ClerkAuth.of(context, listen: false);
      final token = await authState.sessionToken();
      await _service.saveProfile(
        sessionToken: token.jwt,
        payload: {
          'kitchenName': _kitchenNameController.text.trim(),
          'description': _descriptionController.text.trim(),
          'phoneNumber': _phoneController.text.trim(),
          'cityName': obourCityName,
          'regionName': _location.regionName,
          'addressLine': _addressController.text.trim(),
          'latitude': _location.latitude,
          'longitude': _location.longitude,
          'logoUrl': _sanitizedImageUrl(_logoController.text),
          'coverImageUrl': _sanitizedImageUrl(_coverController.text),
          'instapayHandle': _instapayHandleController.text.trim(),
          'instapayLink': _instapayLinkController.text.trim(),
          'nationalIdImageUrl': _sanitizedImageUrl(_nationalIdController.text),
        },
      );

      await _clearDraft();

      if (!mounted) {
        return;
      }

      await _showSubmittedAndGoHome();
    } catch (error) {
      if (!mounted) {
        return;
      }
      showFriendlyError(context, error: error);
      if (mounted) {
        setState(() => _isSaving = false);
      }
    }
  }

  Future<void> _showSubmittedAndGoHome() async {
    showDialog<void>(
      context: context,
      barrierDismissible: false,
      builder: (dialogContext) {
        return const AlertDialog(
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.all(Radius.circular(24)),
          ),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              SizedBox(height: 8),
              Icon(
                Icons.check_circle_outline_rounded,
                color: Color(0xFF059669),
                size: 48,
              ),
              SizedBox(height: 16),
              Text(
                'تم إرسال بيانات المطبخ',
                textAlign: TextAlign.center,
                style: TextStyle(
                  fontWeight: FontWeight.w800,
                  fontSize: 18,
                ),
              ),
              SizedBox(height: 12),
              Text(
                'سوف يتم مراجعة بياناتك من التطبيق',
                textAlign: TextAlign.center,
                style: TextStyle(height: 1.6),
              ),
              SizedBox(height: 10),
              Text(
                'جاري تحويلك إلى لوحة التحكم',
                textAlign: TextAlign.center,
                style: TextStyle(
                  fontWeight: FontWeight.w600,
                  color: TakkaColors.secondary,
                ),
              ),
              SizedBox(height: 18),
              SizedBox(
                width: 28,
                height: 28,
                child: CircularProgressIndicator(strokeWidth: 2.5),
              ),
            ],
          ),
        );
      },
    );

    await Future<void>.delayed(const Duration(milliseconds: 2800));

    if (!mounted) {
      return;
    }

    try {
      final authState = ClerkAuth.of(context, listen: false);
      await authState.refreshClient();
    } catch (_) {}

    if (!mounted) {
      return;
    }

    Navigator.of(context).pop(); // close dialog
    if (!widget.embeddedAsRoot && Navigator.of(context).canPop()) {
      Navigator.of(context).pop(); // leave onboarding route
    }

    widget.onCompleted?.call();
  }

  Future<void> _uploadImage(
    TextEditingController controller,
    String purpose,
  ) async {
    setState(() => _uploadingPurpose = purpose);
    try {
      final authState = ClerkAuth.of(context, listen: false);
      final token = await authState.sessionToken();
      final url = await _uploadService.pickAndUploadImage(
        sessionToken: token.jwt,
        purpose: purpose,
        context: context,
      );

      if (url != null && mounted) {
        controller.text = url;
        setState(() {});
        await _saveDraft();
      }
    } catch (error) {
      if (!mounted) {
        return;
      }
      showFriendlyError(context, error: error);
    } finally {
      if (mounted) {
        setState(() => _uploadingPurpose = null);
      }
    }
  }
}
