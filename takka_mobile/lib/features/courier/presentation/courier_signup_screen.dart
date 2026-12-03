import 'package:flutter/material.dart';

import '../../../core/auth/session_token.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/ui/friendly_error.dart';
import '../../../core/validation/phone.dart';
import '../data/courier_install_id.dart';
import '../data/courier_models.dart';
import '../data/courier_service.dart';
import '../data/courier_share.dart';

const _vehicles = <(String, String, IconData)>[
  ('motorcycle', 'موتوسيكل', Icons.two_wheeler_rounded),
  ('bicycle', 'عجلة', Icons.pedal_bike_rounded),
  ('car', 'عربية', Icons.directions_car_rounded),
  ('walking', 'مشي', Icons.directions_walk_rounded),
];

/// Courier signup. A referral code from an accepted courier is mandatory
/// (unless the admin turned the requirement off).
class CourierSignupScreen extends StatefulWidget {
  const CourierSignupScreen({
    super.key,
    required this.codeRequired,
    required this.onRegistered,
    this.vehicleTypes = defaultCourierVehicleTypes,
  });

  final bool codeRequired;

  /// Vehicle ids the admin enabled. Only these are offered.
  final List<String> vehicleTypes;

  /// Called after the profile is created (the hub then asks for the photos).
  final VoidCallback onRegistered;

  @override
  State<CourierSignupScreen> createState() => _CourierSignupScreenState();
}

class _CourierSignupScreenState extends State<CourierSignupScreen> {
  final _service = const CourierService();
  final _formKey = GlobalKey<FormState>();
  final _name = TextEditingController();
  final _phone = TextEditingController();
  final _nationalId = TextEditingController();
  final _code = TextEditingController();

  late String _vehicle = _offeredVehicles.first.$1;
  bool _checkingCode = false;
  bool _submitting = false;
  String? _validatedCode;
  String? _codeMessage;
  bool _codeOk = false;
  String? _error;

  List<(String, String, IconData)> get _offeredVehicles {
    final offered = [
      for (final vehicle in _vehicles)
        if (widget.vehicleTypes.contains(vehicle.$1)) vehicle,
    ];
    return offered.isEmpty ? [_vehicles.first] : offered;
  }

  @override
  void dispose() {
    _name.dispose();
    _phone.dispose();
    _nationalId.dispose();
    _code.dispose();
    super.dispose();
  }

  Future<void> _checkCode() async {
    final normalized = normalizeReferralCodeInput(_code.text);
    if (normalized == null) {
      setState(() {
        _codeOk = false;
        _validatedCode = null;
        _codeMessage = 'الكود شكله غلط. مثال: SK-AB23CD';
      });
      return;
    }
    setState(() {
      _checkingCode = true;
      _codeMessage = null;
    });
    try {
      final jwt = await requireSessionJwt(context);
      final result = await _service.validateReferral(
        sessionToken: jwt,
        code: normalized,
      );
      if (!mounted) return;
      setState(() {
        _checkingCode = false;
        _codeOk = result.valid;
        _validatedCode = result.valid ? normalized : null;
        _codeMessage = result.valid
            ? (result.referrerFirstName != null
                  ? 'الكود شغّال (من ${result.referrerFirstName})'
                  : 'الكود شغّال')
            : (result.error ?? 'الكود غلط أو مش شغّال.');
      });
    } catch (error) {
      if (!mounted) return;
      setState(() {
        _checkingCode = false;
        _codeOk = false;
        _codeMessage = friendlyErrorMessage(error);
      });
    }
  }

  Future<void> _submit() async {
    if (!(_formKey.currentState?.validate() ?? false)) return;

    final needsCode = widget.codeRequired || _code.text.trim().isNotEmpty;
    final code = normalizeReferralCodeInput(_code.text);
    if (needsCode && code == null) {
      setState(() => _error = 'اكتب كود الترشيح الأول.');
      return;
    }
    if (needsCode && _validatedCode != code) {
      await _checkCode();
      if (!mounted || !_codeOk) return;
    }

    setState(() {
      _submitting = true;
      _error = null;
    });
    try {
      final jwt = await requireSessionJwt(context);
      await _service.register(
        sessionToken: jwt,
        fullName: _name.text.trim(),
        phoneNumber: normalizePhone(_phone.text),
        nationalId: normalizeNationalIdInput(_nationalId.text)!,
        vehicleType: _vehicle,
        installId: await courierInstallId(),
        referralCode: code ?? '',
      );
      if (!mounted) return;
      widget.onRegistered();
    } catch (error) {
      if (!mounted) return;
      setState(() {
        _submitting = false;
        _error = friendlyErrorMessage(error);
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    return Directionality(
      textDirection: TextDirection.rtl,
      child: Scaffold(
        appBar: AppBar(title: const Text('سجّل كمندوب في سِكّة')),
        body: Form(
          key: _formKey,
          child: ListView(
            padding: const EdgeInsets.all(20),
            children: [
              Text(
                'بياناتك بتتراجع بمكالمة سريعة قبل القبول.',
                style: theme.textTheme.bodyMedium?.copyWith(
                  color: TakkaColors.muted,
                  height: 1.6,
                ),
              ),
              const SizedBox(height: 16),
              TextFormField(
                controller: _name,
                textInputAction: TextInputAction.next,
                decoration: const InputDecoration(
                  labelText: 'الاسم بالكامل (زي البطاقة)',
                ),
                validator: (value) {
                  final text = (value ?? '').trim();
                  return text.length < 3 || text.length > 80
                      ? 'اكتب اسمك بالكامل'
                      : null;
                },
              ),
              const SizedBox(height: 14),
              TextFormField(
                controller: _phone,
                keyboardType: TextInputType.phone,
                textInputAction: TextInputAction.next,
                decoration: const InputDecoration(
                  labelText: 'رقم الموبايل (واتساب)',
                  hintText: '01XXXXXXXXX',
                ),
                validator: (value) => phoneValidationMessage(value ?? ''),
              ),
              const SizedBox(height: 14),
              TextFormField(
                controller: _nationalId,
                keyboardType: TextInputType.number,
                textInputAction: TextInputAction.next,
                maxLength: 14,
                decoration: const InputDecoration(
                  labelText: 'الرقم القومي (14 رقم)',
                  counterText: '',
                ),
                validator: (value) =>
                    normalizeNationalIdInput(value ?? '') == null
                    ? 'الرقم القومي لازم يكون 14 رقم صح'
                    : null,
              ),
              const SizedBox(height: 18),
              const Text(
                'وسيلة التوصيل',
                style: TextStyle(fontWeight: FontWeight.w800),
              ),
              const SizedBox(height: 8),
              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: [
                  for (final (value, label, icon) in _offeredVehicles)
                    ChoiceChip(
                      avatar: Icon(icon, size: 18),
                      label: Text(label),
                      selected: _vehicle == value,
                      onSelected: (_) => setState(() => _vehicle = value),
                    ),
                ],
              ),
              const SizedBox(height: 18),
              TextFormField(
                controller: _code,
                textCapitalization: TextCapitalization.characters,
                textInputAction: TextInputAction.done,
                onChanged: (_) => setState(() {
                  _codeOk = false;
                  _validatedCode = null;
                  _codeMessage = null;
                }),
                decoration: InputDecoration(
                  labelText: widget.codeRequired
                      ? 'كود الترشيح (إجباري)'
                      : 'كود الترشيح',
                  hintText: 'SK-AB23CD',
                  suffixIcon: _checkingCode
                      ? const Padding(
                          padding: EdgeInsets.all(12),
                          child: SizedBox(
                            width: 18,
                            height: 18,
                            child: CircularProgressIndicator(strokeWidth: 2),
                          ),
                        )
                      : TextButton(
                          onPressed: _checkCode,
                          child: const Text('تحقق'),
                        ),
                ),
                validator: (value) =>
                    widget.codeRequired && (value ?? '').trim().isEmpty
                    ? 'لازم كود ترشيح من مندوب'
                    : null,
              ),
              if (_codeMessage != null) ...[
                const SizedBox(height: 6),
                Text(
                  _codeMessage!,
                  style: TextStyle(
                    color: _codeOk
                        ? const Color(0xFF2E7D32)
                        : theme.colorScheme.error,
                  ),
                ),
              ],
              if (_error != null) ...[
                const SizedBox(height: 14),
                Text(
                  _error!,
                  style: TextStyle(color: theme.colorScheme.error, height: 1.5),
                ),
              ],
              const SizedBox(height: 22),
              FilledButton(
                onPressed: _submitting ? null : _submit,
                style: FilledButton.styleFrom(
                  padding: const EdgeInsets.symmetric(vertical: 16),
                ),
                child: _submitting
                    ? const SizedBox(
                        width: 20,
                        height: 20,
                        child: CircularProgressIndicator(strokeWidth: 2),
                      )
                    : const Text('إرسال الطلب'),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
