import 'package:flutter/material.dart';

import '../../../core/auth/session_token.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/ui/friendly_error.dart';
import '../../../core/ui/takka_error_retry.dart';
import '../data/courier_delivery.dart';
import 'courier_call_buttons.dart';

/// One delivery for the courier: go to the kitchen, pick up, then hand over with
/// the customer's 4-digit code. The courier collects only the delivery fee.
class CourierJobScreen extends StatefulWidget {
  const CourierJobScreen({super.key, required this.jobId});

  final String jobId;

  @override
  State<CourierJobScreen> createState() => _CourierJobScreenState();
}

class _CourierJobScreenState extends State<CourierJobScreen> {
  final _service = const CourierDeliveryService();
  final _code = TextEditingController();
  late Future<CourierJob> _future = _load();
  bool _busy = false;
  String? _error;

  @override
  void dispose() {
    _code.dispose();
    super.dispose();
  }

  Future<CourierJob> _load() async {
    final jwt = await requireSessionJwt(context);
    return _service.loadJob(sessionToken: jwt, jobId: widget.jobId);
  }

  void _reload() => setState(() => _future = _load());

  Future<void> _run(Future<void> Function(String jwt) action) async {
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final jwt = await requireSessionJwt(context);
      await action(jwt);
      if (!mounted) return;
      setState(() => _busy = false);
      _reload();
    } catch (error) {
      if (!mounted) return;
      setState(() {
        _busy = false;
        _error = friendlyErrorMessage(error);
      });
    }
  }

  Future<void> _pickUp() async {
    final ok = await showDialog<bool>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: const Text('استلمت الأوردر من المطبخ؟'),
        content: const Text('اتأكد إن الأوردر كامل ومقفول كويس قبل ما تمشي.'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(dialogContext, false), child: const Text('لسه')),
          FilledButton(onPressed: () => Navigator.pop(dialogContext, true), child: const Text('استلمت')),
        ],
      ),
    );
    if (ok == true) {
      await _run((jwt) => _service.pickUp(sessionToken: jwt, jobId: widget.jobId));
    }
  }

  Future<void> _deliver() async {
    final code = normalizeDeliveryCodeInput(_code.text);
    if (code == null) {
      setState(() => _error = 'اكتب كود الاستلام اللي مع العميل (4 أرقام).');
      return;
    }
    await _run((jwt) => _service.deliver(sessionToken: jwt, jobId: widget.jobId, code: code));
    if (mounted && _error == null) _code.clear();
  }

  @override
  Widget build(BuildContext context) {
    return Directionality(
      textDirection: TextDirection.rtl,
      child: Scaffold(
        appBar: AppBar(title: const Text('توصيلة سِكّة')),
        body: FutureBuilder<CourierJob>(
          future: _future,
          builder: (context, snapshot) {
            if (snapshot.connectionState != ConnectionState.done) {
              return const Center(child: CircularProgressIndicator());
            }
            if (snapshot.hasError || snapshot.data == null) {
              return ListView(children: [TakkaErrorRetry(onRetry: _reload)]);
            }
            final job = snapshot.data!;
            return ListView(
              padding: const EdgeInsets.all(20),
              children: [
                Text('طلب ${job.orderNumber}',
                    style: const TextStyle(fontSize: 20, fontWeight: FontWeight.w800)),
                const SizedBox(height: 6),
                Text(job.stage.courierLabel,
                    style: const TextStyle(color: TakkaColors.muted)),
                const SizedBox(height: 14),
                _PlaceCard(
                  title: 'الاستلام من المطبخ',
                  place: job.kitchen,
                  callLabel: 'كلّم المطبخ',
                ),
                const SizedBox(height: 12),
                _PlaceCard(
                  title: 'التسليم للعميل',
                  place: job.dropoff,
                  callLabel: 'كلّم العميل',
                ),
                const SizedBox(height: 12),
                Card(
                  color: const Color(0xFFFFF4E0),
                  child: Padding(
                    padding: const EdgeInsets.all(16),
                    child: Text(
                      'حساب الأكل اتدفع للمطبخ. حصّل من العميل رسوم التوصيل بس: ${job.deliveryFee.toStringAsFixed(0)} ج.',
                      style: const TextStyle(fontWeight: FontWeight.w700, height: 1.6),
                    ),
                  ),
                ),
                const SizedBox(height: 16),
                if (job.stage == CourierJobStage.accepted)
                  FilledButton.icon(
                    onPressed: _busy ? null : _pickUp,
                    icon: const Icon(Icons.shopping_bag_outlined),
                    label: const Text('استلمت الأوردر من المطبخ'),
                    style: FilledButton.styleFrom(padding: const EdgeInsets.symmetric(vertical: 16)),
                  ),
                if (job.stage == CourierJobStage.pickedUp) ...[
                  const Text('كود الاستلام', style: TextStyle(fontWeight: FontWeight.w800)),
                  const SizedBox(height: 6),
                  const Text('اطلب من العميل الكود اللي ظاهر في صفحة الطلب عنده.',
                      style: TextStyle(color: TakkaColors.muted)),
                  const SizedBox(height: 8),
                  TextField(
                    controller: _code,
                    keyboardType: TextInputType.number,
                    maxLength: 4,
                    textAlign: TextAlign.center,
                    textDirection: TextDirection.ltr,
                    style: const TextStyle(fontSize: 28, letterSpacing: 12, fontWeight: FontWeight.w800),
                    decoration: const InputDecoration(counterText: '', hintText: '••••'),
                  ),
                  const SizedBox(height: 10),
                  FilledButton.icon(
                    onPressed: _busy ? null : _deliver,
                    icon: const Icon(Icons.verified_outlined),
                    label: const Text('تأكيد التسليم'),
                    style: FilledButton.styleFrom(padding: const EdgeInsets.symmetric(vertical: 16)),
                  ),
                ],
                if (job.stage == CourierJobStage.delivered)
                  const Card(
                    child: Padding(
                      padding: EdgeInsets.all(16),
                      child: Text('اتسلّم. شكرًا! 🎉', style: TextStyle(fontWeight: FontWeight.w800)),
                    ),
                  ),
                if (_busy) ...[
                  const SizedBox(height: 12),
                  const Center(child: CircularProgressIndicator()),
                ],
                if (_error != null) ...[
                  const SizedBox(height: 12),
                  Text(_error!, style: TextStyle(color: Theme.of(context).colorScheme.error)),
                ],
              ],
            );
          },
        ),
      ),
    );
  }
}

class _PlaceCard extends StatelessWidget {
  const _PlaceCard({required this.title, required this.place, required this.callLabel});

  final String title;
  final CourierJobPlace place;
  final String callLabel;

  @override
  Widget build(BuildContext context) {
    final lines = [
      place.name,
      place.address ?? place.area,
      if (place.landmark != null) 'علامة: ${place.landmark}',
    ].whereType<String>();
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text(title, style: const TextStyle(fontWeight: FontWeight.w800)),
            const SizedBox(height: 6),
            for (final line in lines) Text(line, style: const TextStyle(height: 1.5)),
            const SizedBox(height: 10),
            CallAndMapButtons(
              phone: place.phone,
              callLabel: callLabel,
              latitude: place.latitude,
              longitude: place.longitude,
            ),
          ],
        ),
      ),
    );
  }
}
