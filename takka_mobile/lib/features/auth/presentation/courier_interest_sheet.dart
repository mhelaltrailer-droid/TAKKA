import 'package:flutter/material.dart';

import '../../../core/theme/app_theme.dart';
import '../../../core/validation/phone.dart';
import '../data/courier_interest_service.dart';
import '../data/role_pick.dart';

/// «سِكّة جاية قريب 🛵»: shown when courier signup is still closed.
/// Works without an account. Pops `true` after the number is saved.
Future<bool> showCourierInterestSheet(
  BuildContext context, {
  required List<String> vehicleTypes,
  CourierInterestService? service,
}) async {
  final saved = await showModalBottomSheet<bool>(
    context: context,
    isScrollControlled: true,
    useSafeArea: true,
    backgroundColor: Colors.white,
    shape: const RoundedRectangleBorder(
      borderRadius: BorderRadius.vertical(top: Radius.circular(28)),
    ),
    builder: (_) => Directionality(
      textDirection: TextDirection.rtl,
      child: CourierInterestSheet(
        vehicleTypes: vehicleTypes,
        service: service ?? CourierInterestService(),
      ),
    ),
  );
  return saved == true;
}

class CourierInterestSheet extends StatefulWidget {
  const CourierInterestSheet({
    super.key,
    required this.vehicleTypes,
    required this.service,
  });

  /// Admin-enabled vehicle ids; only these are offered.
  final List<String> vehicleTypes;
  final CourierInterestService service;

  @override
  State<CourierInterestSheet> createState() => _CourierInterestSheetState();
}

class _CourierInterestSheetState extends State<CourierInterestSheet> {
  final _formKey = GlobalKey<FormState>();
  final _name = TextEditingController();
  final _phone = TextEditingController();
  late String _vehicle = widget.vehicleTypes.first;
  var _submitting = false;
  String? _error;

  @override
  void dispose() {
    _name.dispose();
    _phone.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (_submitting || !(_formKey.currentState?.validate() ?? false)) return;
    setState(() {
      _submitting = true;
      _error = null;
    });
    try {
      await widget.service.submit(
        name: _name.text.trim(),
        phone: normalizePhone(_phone.text),
        vehicleType: _vehicle,
      );
      if (!mounted) return;
      Navigator.of(context).pop(true);
    } on CourierInterestException catch (error) {
      if (!mounted) return;
      setState(() {
        _submitting = false;
        _error = error.message;
      });
    }
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final bottomInset = MediaQuery.viewInsetsOf(context).bottom;

    return Padding(
      padding: EdgeInsets.fromLTRB(22, 18, 22, 22 + bottomInset),
      child: SingleChildScrollView(
        child: Form(
          key: _formKey,
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(
                courierComingSoonTitle,
                textAlign: TextAlign.center,
                style: theme.textTheme.headlineSmall?.copyWith(
                  fontWeight: FontWeight.w900,
                ),
              ),
              const SizedBox(height: 8),
              Text(
                '$courierComingSoonBody.',
                textAlign: TextAlign.center,
                style: theme.textTheme.bodyMedium?.copyWith(
                  color: TakkaColors.muted,
                  height: 1.6,
                ),
              ),
              const SizedBox(height: 18),
              TextFormField(
                controller: _name,
                textInputAction: TextInputAction.next,
                maxLength: 80,
                decoration: const InputDecoration(
                  labelText: 'الاسم',
                  counterText: '',
                ),
                validator: (value) =>
                    (value?.trim().length ?? 0) < 2 ? 'اكتب اسمك' : null,
              ),
              const SizedBox(height: 12),
              TextFormField(
                controller: _phone,
                keyboardType: TextInputType.phone,
                textDirection: TextDirection.ltr,
                textInputAction: TextInputAction.done,
                decoration: const InputDecoration(
                  labelText: 'رقم الموبايل',
                  hintText: '01XXXXXXXXX',
                ),
                validator: (value) => phoneValidationMessage(value ?? ''),
              ),
              const SizedBox(height: 14),
              Text(
                'نوع المركبة',
                style: theme.textTheme.titleSmall?.copyWith(
                  fontWeight: FontWeight.w800,
                ),
              ),
              const SizedBox(height: 8),
              Wrap(
                spacing: 10,
                children: [
                  for (final id in widget.vehicleTypes)
                    ChoiceChip(
                      label: Text(courierVehicleLabel(id)),
                      selected: _vehicle == id,
                      onSelected: _submitting
                          ? null
                          : (_) => setState(() => _vehicle = id),
                    ),
                ],
              ),
              if (_error != null) ...[
                const SizedBox(height: 12),
                Text(
                  _error!,
                  style: TextStyle(color: theme.colorScheme.error, height: 1.5),
                ),
              ],
              const SizedBox(height: 18),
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
                    : const Text('سجّلني'),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
