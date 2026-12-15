import 'package:flutter/material.dart';

import '../../../core/auth/session_token.dart';
import '../../../core/config/app_config.dart';
import '../../../core/theme/app_theme.dart';
import '../data/courier_models.dart';
import '../data/courier_service.dart';
import 'courier_hub_screen.dart';

/// «اشتغل مندوب توصيل مع سِكّة» row for the account screens.
/// Hidden when [AppConfig.courierEnabled] is false (Play builds), or unless the
/// admin opened courier signup (or the person already registered); any loading
/// error also hides it, so it never blocks the account screen.
class CourierEntryTile extends StatefulWidget {
  const CourierEntryTile({super.key});

  @override
  State<CourierEntryTile> createState() => _CourierEntryTileState();
}

class _CourierEntryTileState extends State<CourierEntryTile> {
  CourierMe? _me;

  @override
  void initState() {
    super.initState();
    if (AppConfig.courierEnabled) {
      _load();
    }
  }

  Future<void> _load() async {
    try {
      final jwt = await requireSessionJwt(context);
      final me = await const CourierService().loadMe(sessionToken: jwt);
      if (mounted) setState(() => _me = me);
    } catch (_) {
      // Stay hidden.
    }
  }

  @override
  Widget build(BuildContext context) {
    if (!AppConfig.courierEnabled) return const SizedBox.shrink();
    final me = _me;
    if (me == null || !me.showEntry) return const SizedBox.shrink();
    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: Material(
        color: Colors.white,
        borderRadius: BorderRadius.circular(18),
        child: InkWell(
          borderRadius: BorderRadius.circular(18),
          onTap: () async {
            await Navigator.of(context).push<void>(
              MaterialPageRoute<void>(builder: (_) => const CourierHubScreen()),
            );
            if (mounted) _load();
          },
          child: Container(
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(18),
              border: Border.all(color: TakkaColors.softLine),
            ),
            child: Row(
              children: [
                const Icon(Icons.two_wheeler_rounded, color: TakkaColors.primary),
                const SizedBox(width: 12),
                Expanded(
                  child: Text(
                    me.registered
                        ? 'حالة طلبي كمندوب سِكّة'
                        : 'اشتغل مندوب توصيل مع سِكّة',
                    style: const TextStyle(fontWeight: FontWeight.w700),
                  ),
                ),
                const Icon(Icons.chevron_left_rounded),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
