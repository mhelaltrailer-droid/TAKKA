import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:share_plus/share_plus.dart';

import '../../../core/auth/session_token.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/ui/takka_error_retry.dart';
import '../data/courier_models.dart';
import '../data/courier_service.dart';
import '../data/courier_share.dart';
import 'courier_documents_screen.dart';
import 'courier_jobs_screen.dart';
import 'courier_signup_screen.dart';

/// «اشتغل مندوب مع سِكّة»: intro + signup, then the status of the review,
/// the photos still missing and (once accepted) the courier's own referral code.
class CourierHubScreen extends StatefulWidget {
  const CourierHubScreen({super.key});

  @override
  State<CourierHubScreen> createState() => _CourierHubScreenState();
}

class _CourierHubScreenState extends State<CourierHubScreen> {
  final _service = const CourierService();
  late Future<CourierMe> _future = _load();

  Future<CourierMe> _load() async {
    final jwt = await requireSessionJwt(context);
    return _service.loadMe(sessionToken: jwt);
  }

  void _reload() => setState(() => _future = _load());

  Future<void> _openSignup(CourierMe me) async {
    await Navigator.of(context).push<void>(
      MaterialPageRoute<void>(
        builder: (signupContext) => CourierSignupScreen(
          codeRequired: me.codeRequired,
          vehicleTypes: me.vehicleTypes,
          onRegistered: () => Navigator.of(signupContext).pop(),
        ),
      ),
    );
    if (!mounted) return;
    try {
      final jwt = await requireSessionJwt(context);
      final fresh = await _service.loadMe(sessionToken: jwt);
      if (!mounted) return;
      setState(() => _future = Future.value(fresh));
      // Straight to the photos after a successful signup.
      if (fresh.registered) await _openDocuments(fresh);
    } catch (_) {
      if (mounted) _reload();
    }
  }

  Future<void> _openDocuments(CourierMe me) async {
    await Navigator.of(context).push<bool>(
      MaterialPageRoute<bool>(builder: (_) => CourierDocumentsScreen(me: me)),
    );
    if (mounted) _reload();
  }

  @override
  Widget build(BuildContext context) {
    return Directionality(
      textDirection: TextDirection.rtl,
      child: Scaffold(
        appBar: AppBar(title: const Text('اشتغل مندوب مع سِكّة')),
        body: FutureBuilder<CourierMe>(
          future: _future,
          builder: (context, snapshot) {
            if (snapshot.connectionState != ConnectionState.done) {
              return const Center(child: CircularProgressIndicator());
            }
            if (snapshot.hasError || snapshot.data == null) {
              return ListView(children: [TakkaErrorRetry(onRetry: _reload)]);
            }
            final me = snapshot.data!;
            return RefreshIndicator(
              onRefresh: () async {
                final next = _load();
                setState(() => _future = next);
                await next;
              },
              child: ListView(
                padding: const EdgeInsets.all(20),
                children: me.registered
                    ? _registeredChildren(me)
                    : _introChildren(me),
              ),
            );
          },
        ),
      ),
    );
  }

  List<Widget> _introChildren(CourierMe me) {
    if (!me.signupEnabled) {
      return const [
        _InfoCard(
          icon: Icons.lock_clock_outlined,
          title: 'التسجيل مقفول دلوقتي',
          body: 'هنفتح التسجيل للمناديب قريب. تابعنا.',
        ),
      ];
    }
    return [
      const _InfoCard(
        icon: Icons.two_wheeler_rounded,
        title: 'وصّل مع سِكّة',
        body:
            'سجّل ببياناتك وبكود ترشيح من مندوب معانا، وهنكلمك على رقمك نراجع بياناتك ونقبلك.',
      ),
      const SizedBox(height: 16),
      FilledButton.icon(
        onPressed: () => _openSignup(me),
        icon: const Icon(Icons.how_to_reg_outlined),
        label: const Text('سجّل كمندوب'),
        style: FilledButton.styleFrom(
          padding: const EdgeInsets.symmetric(vertical: 16),
        ),
      ),
    ];
  }

  List<Widget> _registeredChildren(CourierMe me) {
    final missing = me.missingRequired;
    final children = <Widget>[];

    switch (me.status) {
      case CourierStatusKind.pending:
        children.add(
          _InfoCard(
            icon: Icons.hourglass_top_rounded,
            title: 'طلبك قيد المراجعة',
            body: me.phoneVerified
                ? 'اتأكدنا من رقمك. بنخلّص مراجعة بياناتك وهنبلّغك بالقرار.'
                : 'هنتصل بيك على رقمك في أقرب وقت نراجع بياناتك. خليك جاهز للمكالمة.',
          ),
        );
      case CourierStatusKind.accepted:
        children.add(
          _InfoCard(
            icon: Icons.verified_rounded,
            title: 'مبروك، اتقبلت كمندوب',
            body: me.canReceiveOrders
                ? 'حسابك جاهز لاستلام الطلبات أول ما الخدمة تفتح.'
                : (me.blockedReason ??
                      'كمّل صور المستندات عشان تستلم أول طلب.'),
            color: const Color(0xFF2E7D32),
          ),
        );
      case CourierStatusKind.rejected:
        final reason = (me.rejectionReason ?? '').trim();
        children.add(
          _InfoCard(
            icon: Icons.cancel_outlined,
            title: 'طلبك اترفض',
            body: reason.isEmpty
                ? 'تقدر تكلّم الدعم لو عايز تعرف السبب.'
                : reason,
            color: const Color(0xFFC62828),
          ),
        );
      case CourierStatusKind.suspended:
        children.add(
          const _InfoCard(
            icon: Icons.pause_circle_outline,
            title: 'الحساب موقوف مؤقتًا',
            body: 'كلّم الدعم لمعرفة السبب.',
            color: Color(0xFFC62828),
          ),
        );
    }

    final canUpload =
        me.status == CourierStatusKind.pending ||
        me.status == CourierStatusKind.accepted;
    if (canUpload) {
      children
        ..add(const SizedBox(height: 16))
        ..add(
          Card(
            child: ListTile(
              leading: Icon(
                missing.isEmpty
                    ? Icons.check_circle_rounded
                    : Icons.photo_camera_outlined,
                color: missing.isEmpty
                    ? const Color(0xFF2E7D32)
                    : TakkaColors.secondary,
              ),
              title: const Text(
                'صور المستندات',
                style: TextStyle(fontWeight: FontWeight.w700),
              ),
              subtitle: Text(
                missing.isEmpty
                    ? 'كل الصور المطلوبة اترفعت'
                    : 'ناقص: ${missing.map((t) => t.label).join('، ')}',
              ),
              trailing: const Icon(Icons.chevron_left_rounded),
              onTap: () => _openDocuments(me),
            ),
          ),
        );
    }

    if (me.status == CourierStatusKind.accepted) {
      children
        ..add(const SizedBox(height: 16))
        ..add(
          FilledButton.icon(
            onPressed: () => Navigator.of(context).push<void>(
              MaterialPageRoute<void>(
                builder: (_) => const CourierJobsScreen(),
              ),
            ),
            icon: const Icon(Icons.delivery_dining_rounded),
            label: const Text('طلبات التوصيل'),
            style: FilledButton.styleFrom(
              padding: const EdgeInsets.symmetric(vertical: 16),
            ),
          ),
        );
    }

    final code = me.referralCode;
    if (me.status == CourierStatusKind.accepted &&
        code != null &&
        code.code.isNotEmpty) {
      children
        ..add(const SizedBox(height: 16))
        ..add(_ReferralCard(info: code));
    }
    return children;
  }
}

class _InfoCard extends StatelessWidget {
  const _InfoCard({
    required this.icon,
    required this.title,
    required this.body,
    this.color = TakkaColors.primary,
  });

  final IconData icon;
  final String title;
  final String body;
  final Color color;

  @override
  Widget build(BuildContext context) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Icon(icon, size: 40, color: color),
            const SizedBox(height: 12),
            Text(
              title,
              style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w800),
            ),
            const SizedBox(height: 8),
            Text(
              body,
              style: const TextStyle(height: 1.6, color: TakkaColors.muted),
            ),
          ],
        ),
      ),
    );
  }
}

class _ReferralCard extends StatelessWidget {
  const _ReferralCard({required this.info});

  final CourierReferralCodeInfo info;

  Future<void> _copy(BuildContext context) async {
    await Clipboard.setData(ClipboardData(text: info.code));
    if (!context.mounted) return;
    ScaffoldMessenger.of(
      context,
    ).showSnackBar(const SnackBar(content: Text('اتنسخ الكود')));
  }

  Future<void> _share() async {
    await SharePlus.instance.share(
      ShareParams(text: buildCourierShareText(code: info.code)),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            const Text(
              'كود الترشيح بتاعك',
              style: TextStyle(fontWeight: FontWeight.w800),
            ),
            const SizedBox(height: 10),
            SelectableText(
              info.code,
              textAlign: TextAlign.center,
              textDirection: TextDirection.ltr,
              style: const TextStyle(
                fontSize: 28,
                fontWeight: FontWeight.w800,
                letterSpacing: 2,
              ),
            ),
            const SizedBox(height: 6),
            Text(
              info.active
                  ? 'متبقّي ${info.remaining} من ${info.max} ترشيحات'
                  : 'الكود متوقّف دلوقتي',
              textAlign: TextAlign.center,
              style: const TextStyle(color: TakkaColors.muted),
            ),
            const SizedBox(height: 14),
            Row(
              children: [
                Expanded(
                  child: OutlinedButton.icon(
                    onPressed: () => _copy(context),
                    icon: const Icon(Icons.copy_rounded),
                    label: const Text('نسخ'),
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: FilledButton.icon(
                    onPressed: info.active ? _share : null,
                    icon: const Icon(Icons.share_rounded),
                    label: const Text('شارك'),
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}
