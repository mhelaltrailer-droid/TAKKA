import 'package:flutter/material.dart';

import '../../../core/auth/session_token.dart';
import '../../../core/realtime/pusher_realtime_service.dart';
import '../../../core/theme/app_theme.dart';
import '../../../core/ui/friendly_error.dart';
import '../../../core/ui/takka_error_retry.dart';
import '../data/courier_delivery.dart';
import 'courier_job_screen.dart';

const _jobsChannel = 'sekka-jobs';

/// Courier job board: my current deliveries + open requests. Refreshes on the
/// Pusher "sekka-jobs" event and on pull-to-refresh (no polling).
class CourierJobsScreen extends StatefulWidget {
  const CourierJobsScreen({super.key});

  @override
  State<CourierJobsScreen> createState() => _CourierJobsScreenState();
}

class _CourierJobsScreenState extends State<CourierJobsScreen> {
  final _service = const CourierDeliveryService();
  late Future<CourierJobBoard> _future = _load();
  String? _busyJobId;

  @override
  void initState() {
    super.initState();
    PusherRealtimeService.instance.subscribe(
      channelName: _jobsChannel,
      onEvent: (_) {
        if (mounted) _reload();
      },
    );
  }

  @override
  void dispose() {
    PusherRealtimeService.instance.unsubscribe(_jobsChannel);
    super.dispose();
  }

  Future<CourierJobBoard> _load() async {
    final jwt = await requireSessionJwt(context);
    return _service.loadBoard(sessionToken: jwt);
  }

  void _reload() => setState(() => _future = _load());

  Future<void> _accept(CourierJob job) async {
    setState(() => _busyJobId = job.id);
    try {
      final jwt = await requireSessionJwt(context);
      await _service.accept(sessionToken: jwt, jobId: job.id);
      if (!mounted) return;
      setState(() => _busyJobId = null);
      await _open(job.id);
    } catch (error) {
      if (!mounted) return;
      setState(() => _busyJobId = null);
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(friendlyErrorMessage(error))),
      );
      _reload();
    }
  }

  Future<void> _open(String jobId) async {
    await Navigator.of(context).push<void>(
      MaterialPageRoute<void>(builder: (_) => CourierJobScreen(jobId: jobId)),
    );
    if (mounted) _reload();
  }

  @override
  Widget build(BuildContext context) {
    return Directionality(
      textDirection: TextDirection.rtl,
      child: Scaffold(
        appBar: AppBar(title: const Text('طلبات التوصيل')),
        body: FutureBuilder<CourierJobBoard>(
          future: _future,
          builder: (context, snapshot) {
            if (snapshot.connectionState != ConnectionState.done) {
              return const Center(child: CircularProgressIndicator());
            }
            if (snapshot.hasError || snapshot.data == null) {
              return ListView(children: [TakkaErrorRetry(onRetry: _reload)]);
            }
            final board = snapshot.data!;
            return RefreshIndicator(
              onRefresh: () async {
                final next = _load();
                setState(() => _future = next);
                await next;
              },
              child: ListView(
                padding: const EdgeInsets.all(20),
                children: [
                  if (!board.enabled)
                    const _Note('خدمة سِكّة لسه مش شغّالة. هنبلّغك أول ما تبدأ.')
                  else if (!board.canReceiveOrders)
                    _Note(board.blockedReason ??
                        'لازم حسابك يتقبل وترفع البطاقة والسيلفي قبل أول طلب.'),
                  if (board.active.isNotEmpty) ...[
                    const _Header('طلباتي دلوقتي'),
                    for (final job in board.active)
                      _JobCard(
                        job: job,
                        actionLabel: 'افتح',
                        busy: false,
                        onAction: () => _open(job.id),
                      ),
                  ],
                  if (board.enabled && board.canReceiveOrders) ...[
                    const _Header('طلبات مستنية مندوب'),
                    if (board.open.isEmpty)
                      const _Note('مفيش طلبات دلوقتي. اسحب لتحت للتحديث.')
                    else
                      for (final job in board.open)
                        _JobCard(
                          job: job,
                          actionLabel: 'اقبل الطلب',
                          busy: _busyJobId == job.id,
                          onAction: _busyJobId == null ? () => _accept(job) : null,
                        ),
                  ],
                ],
              ),
            );
          },
        ),
      ),
    );
  }
}

class _Header extends StatelessWidget {
  const _Header(this.text);
  final String text;

  @override
  Widget build(BuildContext context) => Padding(
        padding: const EdgeInsets.only(top: 12, bottom: 8),
        child: Text(text, style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 16)),
      );
}

class _Note extends StatelessWidget {
  const _Note(this.text);
  final String text;

  @override
  Widget build(BuildContext context) => Card(
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Text(text, style: const TextStyle(height: 1.6, color: TakkaColors.muted)),
        ),
      );
}

class _JobCard extends StatelessWidget {
  const _JobCard({
    required this.job,
    required this.actionLabel,
    required this.busy,
    required this.onAction,
  });

  final CourierJob job;
  final String actionLabel;
  final bool busy;
  final VoidCallback? onAction;

  @override
  Widget build(BuildContext context) {
    final from = [job.kitchen.name, job.kitchen.area].whereType<String>().join(' · ');
    final to = job.dropoff.area ?? 'العبور';
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text('طلب ${job.orderNumber}', style: const TextStyle(fontWeight: FontWeight.w800)),
            const SizedBox(height: 6),
            Text('من: $from'),
            Text('إلى: $to'),
            const SizedBox(height: 6),
            Text(
              'هتحصّل من العميل رسوم التوصيل بس: ${job.deliveryFee.toStringAsFixed(0)} ج',
              style: const TextStyle(fontWeight: FontWeight.w700, color: TakkaColors.secondary),
            ),
            const SizedBox(height: 10),
            FilledButton(
              onPressed: busy ? null : onAction,
              child: busy
                  ? const SizedBox(width: 18, height: 18, child: CircularProgressIndicator(strokeWidth: 2))
                  : Text(actionLabel),
            ),
          ],
        ),
      ),
    );
  }
}
