import 'package:flutter/material.dart';

import '../app_scope.dart';
import '../data/models.dart';
import '../data/portal_api.dart';
import '../l10n/app_localizations.dart';
import '../push/push_service.dart';
import 'states.dart';

/// O leitor liga as editorias que quer acompanhar; cada uma é um tópico de push.
class AlertsScreen extends StatefulWidget {
  const AlertsScreen({super.key});

  @override
  State<AlertsScreen> createState() => _AlertsScreenState();
}

class _AlertsScreenState extends State<AlertsScreen> {
  List<Section>? _sections;
  Set<String> _on = {};
  bool _failed = false;
  bool _denied = false;
  bool _started = false;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_started) return;
    _started = true;
    _on = AppScope.of(context).store.alertSections();
    _load();
  }

  Future<void> _load() async {
    setState(() => _failed = false);
    try {
      final home = await AppScope.of(context).api.home();
      if (mounted) setState(() => _sections = home.sections);
    } on PortalException {
      if (mounted) setState(() => _failed = true);
    }
  }

  void _say(String message) =>
      ScaffoldMessenger.of(context)
          .showSnackBar(SnackBar(content: Text(message)));

  Future<void> _toggle(Section section, bool value) async {
    final services = AppScope.of(context);
    final t = AppLocalizations.of(context);
    if (value &&
        await services.push.requestPermission() == PushPermission.denied) {
      setState(() => _denied = true);
      return;
    }
    final next = {..._on};
    value ? next.add(section.slug) : next.remove(section.slug);
    try {
      final topic = topicOf(services.config.newsroom, section.slug);
      value
          ? await services.push.subscribe(topic)
          : await services.push.unsubscribe(topic);
      final token = await services.push.token();
      if (token != null) {
        await services.api.registerDevice(token, next.toList()..sort());
      }
      await services.store.setAlertSections(next);
      if (!mounted) return;
      setState(() {
        _on = next;
        _denied = false;
      });
      _say(t.alertsSaved);
    } on Exception {
      if (mounted) _say(t.alertsError);
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final push = AppScope.of(context).push;
    final sections = _sections;
    Widget body;
    if (!push.available) {
      body = CenteredMessage(title: t.alertsTitle, hint: t.alertsUnavailable);
    } else if (_failed) {
      body = LoadFailed(onRetry: _load);
    } else if (sections == null) {
      body = const Loading();
    } else {
      body = ListView(
        children: [
          Padding(
            padding: const EdgeInsets.all(16),
            child: Text(t.alertsIntro),
          ),
          if (_denied)
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 0, 16, 12),
              child: Text(
                t.alertsDenied,
                style: TextStyle(color: Theme.of(context).colorScheme.error),
              ),
            ),
          for (final s in sections)
            SwitchListTile(
              title: Text(s.name),
              value: _on.contains(s.slug),
              onChanged: (v) => _toggle(s, v),
            ),
        ],
      );
    }
    return Scaffold(
      appBar: AppBar(title: Text(t.alertsTitle)),
      body: body,
    );
  }
}
