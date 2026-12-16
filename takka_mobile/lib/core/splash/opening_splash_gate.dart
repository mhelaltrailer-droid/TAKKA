import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter/scheduler.dart';
import 'package:lottie/lottie.dart';

import '../theme/app_theme.dart';

/// Cream tile fill from `takka_logo_anim.json` (`[1, 0.9843, 0.9373]`).
const Color kOpeningSplashBackground = Color(0xFFFFFBEF);

const String kOpeningSplashLottieAsset =
    'assets/branding/takka_logo_anim.json';

/// Full-screen Lottie opening shown once per process start, then fades into
/// [child]. Auth / startup routing under [child] keeps running while this plays.
class OpeningSplashGate extends StatefulWidget {
  const OpeningSplashGate({
    super.key,
    required this.child,
    this.animationAsset = kOpeningSplashLottieAsset,
    this.playDuration = const Duration(milliseconds: 5000),
    this.fadeDuration = const Duration(milliseconds: 450),
    this.bypassAnimation,
  });

  final Widget child;
  final String animationAsset;

  /// Hard cap so a stalled asset load cannot block past the approved length.
  final Duration playDuration;
  final Duration fadeDuration;

  /// When non-null, forces whether the animation runs. When null, widget tests
  /// skip the overlay so existing pumps stay fast.
  final bool? bypassAnimation;

  @override
  State<OpeningSplashGate> createState() => _OpeningSplashGateState();
}

class _OpeningSplashGateState extends State<OpeningSplashGate>
    with TickerProviderStateMixin {
  late final AnimationController _lottieController;
  late final AnimationController _fadeController;
  Timer? _hardCap;
  var _exitStarted = false;
  var _overlayGone = false;

  bool get _shouldBypass {
    if (widget.bypassAnimation != null) {
      return widget.bypassAnimation!;
    }
    return WidgetsBinding.instance.runtimeType.toString().contains(
      'TestWidgetsFlutterBinding',
    );
  }

  @override
  void initState() {
    super.initState();
    _lottieController = AnimationController(vsync: this);
    _fadeController = AnimationController(
      vsync: this,
      duration: widget.fadeDuration,
      value: 1,
    );

    if (_shouldBypass) {
      _overlayGone = true;
      return;
    }

    _hardCap = Timer(widget.playDuration, _beginExit);
  }

  @override
  void dispose() {
    _hardCap?.cancel();
    _lottieController.dispose();
    _fadeController.dispose();
    super.dispose();
  }

  void _onLottieLoaded(LottieComposition composition) {
    if (!mounted || _exitStarted || _overlayGone) {
      return;
    }
    _lottieController.duration = composition.duration;
    unawaited(
      _lottieController.forward().whenComplete(() {
        _beginExit();
      }),
    );
  }

  void _beginExit() {
    if (_exitStarted || _overlayGone || !mounted) {
      return;
    }
    _exitStarted = true;
    _hardCap?.cancel();
    unawaited(
      _fadeController.reverse().whenComplete(() {
        if (!mounted) {
          return;
        }
        setState(() => _overlayGone = true);
      }),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Stack(
      fit: StackFit.expand,
      children: [
        widget.child,
        if (!_overlayGone)
          FadeTransition(
            opacity: _fadeController,
            child: _OpeningSplashOverlay(
              animationAsset: widget.animationAsset,
              lottieController: _lottieController,
              onCompositionLoaded: _onLottieLoaded,
              onSkip: _beginExit,
            ),
          ),
      ],
    );
  }
}

class _OpeningSplashOverlay extends StatelessWidget {
  const _OpeningSplashOverlay({
    required this.animationAsset,
    required this.lottieController,
    required this.onCompositionLoaded,
    required this.onSkip,
  });

  final String animationAsset;
  final AnimationController lottieController;
  final ValueChanged<LottieComposition> onCompositionLoaded;
  final VoidCallback onSkip;

  @override
  Widget build(BuildContext context) {
    return Directionality(
      textDirection: TextDirection.rtl,
      child: Material(
        color: kOpeningSplashBackground,
        child: GestureDetector(
          behavior: HitTestBehavior.opaque,
          onTap: onSkip,
          child: Stack(
            fit: StackFit.expand,
            children: [
              Center(
                child: LayoutBuilder(
                  builder: (context, constraints) {
                    final side = (constraints.biggest.shortestSide * 0.72)
                        .clamp(220.0, 420.0);
                    return SizedBox(
                      width: side,
                      height: side,
                      child: Lottie.asset(
                        animationAsset,
                        controller: lottieController,
                        onLoaded: onCompositionLoaded,
                        fit: BoxFit.contain,
                        frameRate: FrameRate.max,
                        // Avoid a stuck frame if decode fails — hard cap still exits.
                        errorBuilder: (context, error, stackTrace) {
                          SchedulerBinding.instance.addPostFrameCallback((_) {
                            onSkip();
                          });
                          return const SizedBox.shrink();
                        },
                      ),
                    );
                  },
                ),
              ),
              Positioned(
                left: 0,
                right: 0,
                bottom: MediaQuery.paddingOf(context).bottom + 28,
                child: IgnorePointer(
                  child: Text(
                    'تخطي',
                    textAlign: TextAlign.center,
                    style: TextStyle(
                      fontSize: 14,
                      fontWeight: FontWeight.w600,
                      letterSpacing: 0.2,
                      color: TakkaColors.muted.withValues(alpha: 0.55),
                    ),
                  ),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
