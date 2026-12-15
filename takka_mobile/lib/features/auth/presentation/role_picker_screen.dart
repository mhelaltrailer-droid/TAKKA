import 'package:flutter/material.dart';

import '../../../core/config/app_config.dart';
import '../../../core/theme/app_theme.dart';
import '../data/courier_interest_service.dart';
import '../data/guest_auth_intent.dart';
import '../data/role_pick.dart';
import 'courier_interest_sheet.dart';
import 'custom_auth_screen.dart';

/// «هتستخدم تكّة إزاي؟»: first step after a guest taps «تسجيل دخول» or
/// «إنشاء حساب». Pops a [GuestAuthIntent] for عميل / مطبخ, and for مندوب سِكّة
/// when [AppConfig.courierEnabled] and courier signup is open. While signup is
/// closed the courier card opens the «سِكّة جاية قريب» sheet and the guest
/// stays here to pick again.
class RolePickerScreen extends StatefulWidget {
  const RolePickerScreen({super.key, required this.mode, this.service});

  /// [AuthMode.signIn] or [AuthMode.signUp]: only changes the wording here.
  final AuthMode mode;
  final CourierInterestService? service;

  @override
  State<RolePickerScreen> createState() => _RolePickerScreenState();
}

class _RolePickerScreenState extends State<RolePickerScreen> {
  late final CourierInterestService _service =
      widget.service ?? CourierInterestService();
  var _checkingCourier = false;

  void _pick(RolePick pick) {
    Navigator.of(context).pop(GuestAuthIntent(role: pick.appRole));
  }

  Future<void> _pickCourier() async {
    if (_checkingCourier) return;
    setState(() => _checkingCourier = true);
    final policy = await _service.loadPolicy();
    if (!mounted) return;
    setState(() => _checkingCourier = false);

    if (policy.signupEnabled) {
      Navigator.of(context).pop(
        GuestAuthIntent(
          role: RolePick.courier.appRole,
          openCourierAfterAuth: true,
        ),
      );
      return;
    }

    final saved = await showCourierInterestSheet(
      context,
      vehicleTypes: policy.vehicleTypes,
      service: _service,
    );
    if (!mounted || !saved) return;
    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(const SnackBar(content: Text(courierInterestSuccess)));
  }

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final isSignUp = widget.mode == AuthMode.signUp;

    return Scaffold(
      appBar: AppBar(title: Text(isSignUp ? 'إنشاء حساب' : 'تسجيل دخول')),
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.fromLTRB(20, 16, 20, 28),
          children: [
            Text(
              rolePickerTitle,
              style: theme.textTheme.headlineSmall?.copyWith(
                fontWeight: FontWeight.w900,
              ),
            ),
            const SizedBox(height: 18),
            _RoleCard(
              key: const ValueKey('role-card-customer'),
              icon: Icons.shopping_bag_outlined,
              pick: RolePick.customer,
              onTap: () => _pick(RolePick.customer),
            ),
            const SizedBox(height: 14),
            _RoleCard(
              key: const ValueKey('role-card-kitchen'),
              icon: Icons.storefront_outlined,
              pick: RolePick.kitchen,
              onTap: () => _pick(RolePick.kitchen),
            ),
            if (AppConfig.courierEnabled) ...[
              const SizedBox(height: 14),
              _RoleCard(
                key: const ValueKey('role-card-courier'),
                icon: Icons.two_wheeler_rounded,
                pick: RolePick.courier,
                loading: _checkingCourier,
                onTap: _pickCourier,
              ),
            ],
            const SizedBox(height: 22),
            Text(
              rolePickerFootnote,
              textAlign: TextAlign.center,
              style: theme.textTheme.bodyMedium?.copyWith(
                color: TakkaColors.muted,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _RoleCard extends StatelessWidget {
  const _RoleCard({
    super.key,
    required this.icon,
    required this.pick,
    required this.onTap,
    this.loading = false,
  });

  final IconData icon;
  final RolePick pick;
  final VoidCallback onTap;
  final bool loading;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: loading ? null : onTap,
      borderRadius: BorderRadius.circular(24),
      child: Container(
        padding: const EdgeInsets.all(20),
        decoration: BoxDecoration(
          color: const Color(0xFFFFFCF8),
          borderRadius: BorderRadius.circular(24),
          border: Border.all(color: TakkaColors.softLine),
        ),
        child: Row(
          children: [
            Container(
              width: 56,
              height: 56,
              decoration: BoxDecoration(
                color: TakkaColors.primary.withValues(alpha: 0.12),
                borderRadius: BorderRadius.circular(18),
              ),
              child: Icon(icon, color: TakkaColors.primary, size: 30),
            ),
            const SizedBox(width: 16),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    pick.title,
                    style: const TextStyle(
                      fontWeight: FontWeight.w900,
                      fontSize: 19,
                    ),
                  ),
                  const SizedBox(height: 4),
                  Text(
                    pick.subtitle,
                    style: const TextStyle(
                      color: TakkaColors.muted,
                      height: 1.45,
                    ),
                  ),
                ],
              ),
            ),
            if (loading)
              const SizedBox(
                width: 20,
                height: 20,
                child: CircularProgressIndicator(strokeWidth: 2),
              )
            else
              const Icon(Icons.chevron_left_rounded, color: TakkaColors.muted),
          ],
        ),
      ),
    );
  }
}
