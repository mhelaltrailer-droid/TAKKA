import 'dart:math' as math;

import 'package:flutter/material.dart';

import '../../../core/theme/app_theme.dart';

/// Visual state of the confirm-order button.
///
/// The state is driven only by the real submit flow: [sending] lasts until
/// the server answers, [success] is shown only after the order was created,
/// and any failure returns the button to [idle] so the customer can retry.
enum OrderSubmitState { idle, sending, success }

/// Confirm-order button with a calm "pot filling up" animation.
///
/// While sending, an orange liquid with a soft wave rises slowly inside the
/// button and three curved steam wisps drift up and dissolve above it, one
/// after another. Below the button, two steps («بيتبعت» then «وصل المطبخ»)
/// fill in on success, when the liquid completes, turns green and a check
/// mark is drawn gradually.
///
/// The fill never shows a fake percentage and never delays the flow: it
/// simply keeps moving until the server responds.
class OrderSubmitButton extends StatefulWidget {
  const OrderSubmitButton({
    super.key,
    required this.state,
    required this.onPressed,
  });

  final OrderSubmitState state;

  /// Called only in [OrderSubmitState.idle]; taps are ignored otherwise so
  /// the order cannot be submitted twice.
  final VoidCallback onPressed;

  @override
  State<OrderSubmitButton> createState() => _OrderSubmitButtonState();
}

class _OrderSubmitButtonState extends State<OrderSubmitButton>
    with TickerProviderStateMixin {
  static const _successGreen = Color(0xFF2E7D32);

  /// Slow, calm rise while waiting for the server. It eases out towards
  /// [_sendingFill] and stays there, so a slow response never looks stuck
  /// at a fake "almost done" percentage.
  static const _sendingFill = 0.82;

  late final AnimationController _steamController;
  late final AnimationController _waveController;
  late final AnimationController _checkController;

  bool get _reduceMotion =>
      MediaQuery.maybeOf(context)?.disableAnimations ?? false;

  @override
  void initState() {
    super.initState();
    _steamController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 3000),
    );
    _waveController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 7000),
    );
    _checkController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 900),
    );
    _syncAnimations();
  }

  @override
  void didUpdateWidget(OrderSubmitButton oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.state != widget.state) {
      _syncAnimations();
    }
  }

  void _syncAnimations() {
    switch (widget.state) {
      case OrderSubmitState.sending:
        if (!_steamController.isAnimating) {
          _steamController.repeat();
        }
        if (!_waveController.isAnimating) {
          _waveController.repeat();
        }
        _checkController.reset();
      case OrderSubmitState.success:
        _steamController.stop();
        _waveController.stop();
        _checkController.forward(from: 0);
      case OrderSubmitState.idle:
        _steamController.stop();
        _waveController.stop();
        _checkController.reset();
    }
  }

  @override
  void dispose() {
    _steamController.dispose();
    _waveController.dispose();
    _checkController.dispose();
    super.dispose();
  }

  String get _label => switch (widget.state) {
    OrderSubmitState.idle => 'إرسال الطلب',
    OrderSubmitState.sending => 'بنبعت طلبك للمطبخ…',
    OrderSubmitState.success => 'طلبك وصل للمطبخ',
  };

  @override
  Widget build(BuildContext context) {
    final state = widget.state;
    final reduceMotion = _reduceMotion;
    final fillTarget = switch (state) {
      OrderSubmitState.idle => 0.0,
      OrderSubmitState.sending => _sendingFill,
      OrderSubmitState.success => 1.0,
    };
    final fillDuration = reduceMotion
        ? Duration.zero
        : switch (state) {
            // Slow and calm while waiting; completes gently on success and
            // drains back softly on error.
            OrderSubmitState.sending => const Duration(milliseconds: 3400),
            OrderSubmitState.success => const Duration(milliseconds: 1100),
            OrderSubmitState.idle => const Duration(milliseconds: 800),
          };

    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        // Reserved space so the card does not jump when the steam appears.
        SizedBox(
          height: 40,
          child: AnimatedOpacity(
            opacity: state == OrderSubmitState.sending ? 1 : 0,
            duration: reduceMotion
                ? Duration.zero
                : const Duration(milliseconds: 700),
            curve: Curves.easeInOut,
            child: AnimatedBuilder(
              animation: _steamController,
              builder: (context, _) => CustomPaint(
                size: const Size(110, 40),
                painter: _SteamPainter(
                  progress: reduceMotion ? 0.45 : _steamController.value,
                  color: TakkaColors.muted,
                ),
              ),
            ),
          ),
        ),
        Semantics(
          button: true,
          enabled: state == OrderSubmitState.idle,
          liveRegion: state != OrderSubmitState.idle,
          label: _label,
          child: ExcludeSemantics(
            child: Material(
              color: Colors.transparent,
              child: InkWell(
                onTap: state == OrderSubmitState.idle ? widget.onPressed : null,
                borderRadius: BorderRadius.circular(17),
                child: AnimatedContainer(
                  duration: reduceMotion
                      ? Duration.zero
                      : const Duration(milliseconds: 900),
                  curve: Curves.easeInOut,
                  height: 58,
                  decoration: BoxDecoration(
                    borderRadius: BorderRadius.circular(17),
                    border: Border.all(
                      color: state == OrderSubmitState.success
                          ? _successGreen
                          : TakkaColors.secondary,
                      width: 2,
                    ),
                  ),
                  child: ClipRRect(
                    borderRadius: BorderRadius.circular(15),
                    child: Stack(
                      fit: StackFit.expand,
                      children: [
                        TweenAnimationBuilder<double>(
                          tween: Tween<double>(end: fillTarget),
                          duration: fillDuration,
                          curve: Curves.easeOutCubic,
                          builder: (context, fill, _) {
                            return AnimatedBuilder(
                              animation: Listenable.merge([
                                _waveController,
                                _checkController,
                              ]),
                              builder: (context, _) => CustomPaint(
                                painter: _LiquidPainter(
                                  fill: fill,
                                  wavePhase: reduceMotion
                                      ? 0
                                      : _waveController.value * math.pi * 2,
                                  color: Color.lerp(
                                    TakkaColors.secondary,
                                    _successGreen,
                                    state == OrderSubmitState.success
                                        ? Curves.easeInOut.transform(
                                            _checkController.value,
                                          )
                                        : 0,
                                  )!,
                                ),
                              ),
                            );
                          },
                        ),
                        Center(
                          child: Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              _leadingIcon(state, reduceMotion),
                              AnimatedSwitcher(
                                duration: reduceMotion
                                    ? Duration.zero
                                    : const Duration(milliseconds: 600),
                                switchInCurve: Curves.easeOutCubic,
                                switchOutCurve: Curves.easeInCubic,
                                transitionBuilder: (child, animation) {
                                  return FadeTransition(
                                    opacity: animation,
                                    child: SlideTransition(
                                      position: Tween<Offset>(
                                        begin: const Offset(0, 0.18),
                                        end: Offset.zero,
                                      ).animate(animation),
                                      child: child,
                                    ),
                                  );
                                },
                                child: Text(
                                  _label,
                                  key: ValueKey(state),
                                  style: TextStyle(
                                    fontSize: 16,
                                    fontWeight: FontWeight.w800,
                                    color: state == OrderSubmitState.idle
                                        ? TakkaColors.secondary
                                        : Colors.white,
                                  ),
                                ),
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            ),
          ),
        ),
        const SizedBox(height: 14),
        _OrderSteps(state: state, reduceMotion: reduceMotion),
      ],
    );
  }

  Widget _leadingIcon(OrderSubmitState state, bool reduceMotion) {
    switch (state) {
      case OrderSubmitState.idle:
        return const Padding(
          padding: EdgeInsetsDirectional.only(end: 8),
          child: Icon(
            Icons.shopping_cart_checkout_rounded,
            size: 20,
            color: TakkaColors.secondary,
          ),
        );
      case OrderSubmitState.sending:
        return const SizedBox.shrink();
      case OrderSubmitState.success:
        return Padding(
          padding: const EdgeInsetsDirectional.only(end: 8),
          child: AnimatedBuilder(
            animation: _checkController,
            builder: (context, _) => CustomPaint(
              size: const Size(24, 24),
              painter: _CheckPainter(
                progress: reduceMotion
                    ? 1
                    : Curves.easeInOut.transform(_checkController.value),
              ),
            ),
          ),
        );
    }
  }
}

/// The two steps under the button: «بيتبعت» then «وصل المطبخ».
class _OrderSteps extends StatelessWidget {
  const _OrderSteps({required this.state, required this.reduceMotion});

  final OrderSubmitState state;
  final bool reduceMotion;

  @override
  Widget build(BuildContext context) {
    final sending = state == OrderSubmitState.sending;
    final success = state == OrderSubmitState.success;
    final duration = reduceMotion
        ? Duration.zero
        : const Duration(milliseconds: 900);

    Widget dot(bool active, bool done) {
      return AnimatedContainer(
        duration: duration,
        curve: Curves.easeInOut,
        width: 11,
        height: 11,
        decoration: BoxDecoration(
          shape: BoxShape.circle,
          color: done
              ? _OrderSubmitButtonState._successGreen
              : active
              ? TakkaColors.secondary
              : Colors.white,
          border: Border.all(
            color: done
                ? _OrderSubmitButtonState._successGreen
                : active
                ? TakkaColors.secondary
                : TakkaColors.softLine,
            width: 2,
          ),
        ),
      );
    }

    const labelStyle = TextStyle(fontSize: 12.5, color: TakkaColors.muted);

    return ExcludeSemantics(
      child: Row(
        children: [
          dot(sending, success),
          const SizedBox(width: 7),
          const Text('بيتبعت', style: labelStyle),
          const SizedBox(width: 10),
          Expanded(
            child: ClipRRect(
              borderRadius: BorderRadius.circular(99),
              child: Stack(
                children: [
                  Container(height: 3, color: TakkaColors.softLine),
                  TweenAnimationBuilder<double>(
                    tween: Tween<double>(end: success ? 1 : 0),
                    duration: reduceMotion
                        ? Duration.zero
                        : const Duration(milliseconds: 1400),
                    curve: Curves.easeOutCubic,
                    builder: (context, value, _) => FractionallySizedBox(
                      widthFactor: value,
                      alignment: AlignmentDirectional.centerStart,
                      child: Container(
                        height: 3,
                        color: _OrderSubmitButtonState._successGreen,
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
          const SizedBox(width: 10),
          dot(false, success),
          const SizedBox(width: 7),
          const Text('وصل المطبخ', style: labelStyle),
        ],
      ),
    );
  }
}

/// Three curved steam wisps that rise and dissolve, one after another.
class _SteamPainter extends CustomPainter {
  const _SteamPainter({required this.progress, required this.color});

  /// 0..1 loop progress; each wisp is offset by a third of the cycle.
  final double progress;
  final Color color;

  @override
  void paint(Canvas canvas, Size size) {
    final centers = [size.width * 0.27, size.width * 0.5, size.width * 0.73];
    for (var i = 0; i < centers.length; i++) {
      final phase = (progress + i / centers.length) % 1.0;
      // Fade in gently, then dissolve while rising.
      final opacity = phase < 0.32
          ? phase / 0.32 * 0.5
          : (1 - phase) / 0.68 * 0.5;
      if (opacity <= 0.01) {
        continue;
      }
      final rise = Curves.easeInOut.transform(phase) * 12;
      final x = centers[i];
      final baseY = size.height - 2 - rise;
      final path = Path()
        ..moveTo(x, baseY)
        ..cubicTo(x - 8, baseY - 8, x + 8, baseY - 13, x, baseY - 20)
        ..cubicTo(x - 7, baseY - 26, x + 4, baseY - 30, x - 1, baseY - 36);
      final paint = Paint()
        ..style = PaintingStyle.stroke
        ..strokeWidth = 3.4
        ..strokeCap = StrokeCap.round
        ..color = color.withValues(alpha: opacity.clamp(0.0, 1.0))
        ..maskFilter = const MaskFilter.blur(BlurStyle.normal, 1.6);
      canvas.drawPath(path, paint);
    }
  }

  @override
  bool shouldRepaint(_SteamPainter oldDelegate) =>
      oldDelegate.progress != progress || oldDelegate.color != color;
}

/// Liquid filling the button from the bottom with a soft sine wave surface.
class _LiquidPainter extends CustomPainter {
  const _LiquidPainter({
    required this.fill,
    required this.wavePhase,
    required this.color,
  });

  /// 0..1 of the button height.
  final double fill;
  final double wavePhase;
  final Color color;

  @override
  void paint(Canvas canvas, Size size) {
    if (fill <= 0) {
      return;
    }
    final surfaceY = size.height * (1 - fill);
    // The wave calms down as the button fills completely.
    final amplitude = 3.0 * (1 - fill).clamp(0.0, 1.0) + 0.6;
    final path = Path()..moveTo(0, size.height);
    for (var x = 0.0; x <= size.width; x += 4) {
      final y =
          surfaceY +
          math.sin((x / size.width * math.pi * 2) + wavePhase) * amplitude;
      path.lineTo(x, y);
    }
    path
      ..lineTo(size.width, size.height)
      ..close();
    canvas.drawPath(path, Paint()..color = color);

    // A lighter second wave just under the surface, for depth.
    final highlight = Path()..moveTo(0, size.height);
    for (var x = 0.0; x <= size.width; x += 4) {
      final y =
          surfaceY +
          5 +
          math.sin((x / size.width * math.pi * 2) - wavePhase * 0.7) *
              amplitude;
      highlight.lineTo(x, y);
    }
    highlight
      ..lineTo(size.width, size.height)
      ..close();
    canvas.drawPath(
      highlight,
      Paint()..color = Colors.white.withValues(alpha: 0.14),
    );
  }

  @override
  bool shouldRepaint(_LiquidPainter oldDelegate) =>
      oldDelegate.fill != fill ||
      oldDelegate.wavePhase != wavePhase ||
      oldDelegate.color != color;
}

/// Check mark drawn gradually, like a small «تكّة».
class _CheckPainter extends CustomPainter {
  const _CheckPainter({required this.progress});

  final double progress;

  @override
  void paint(Canvas canvas, Size size) {
    final path = Path()
      ..moveTo(size.width * 0.16, size.height * 0.52)
      ..lineTo(size.width * 0.4, size.height * 0.76)
      ..lineTo(size.width * 0.86, size.height * 0.24);
    final paint = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = 3.2
      ..strokeCap = StrokeCap.round
      ..strokeJoin = StrokeJoin.round
      ..color = Colors.white;
    for (final metric in path.computeMetrics()) {
      canvas.drawPath(
        metric.extractPath(0, metric.length * progress.clamp(0.0, 1.0)),
        paint,
      );
    }
  }

  @override
  bool shouldRepaint(_CheckPainter oldDelegate) =>
      oldDelegate.progress != progress;
}
