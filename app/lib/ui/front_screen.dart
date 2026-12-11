import 'package:flutter/material.dart';

import '../app_scope.dart';
import '../data/models.dart';
import '../data/portal_api.dart';
import '../l10n/app_localizations.dart';
import '../theme.dart';
import 'article_tile.dart';
import 'search_field.dart';
import 'states.dart';

/// Capa do jornal: manchete e últimas, chips por editoria com "carregar mais" por cursor e busca.
class FrontScreen extends StatefulWidget {
  const FrontScreen({super.key});

  @override
  State<FrontScreen> createState() => _FrontScreenState();
}

class _FrontScreenState extends State<FrontScreen> {
  Home? _home;
  bool _failed = false;
  bool _started = false;
  String? _section;
  List<Article> _items = const [];
  String? _next;
  bool _loadingMore = false;
  String _query = '';
  List<Article>? _results;
  bool _searchFailed = false;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_started) return;
    _started = true;
    _loadHome();
  }

  Future<void> _loadHome() async {
    setState(() => _failed = false);
    try {
      final home = await AppScope.of(context).api.home();
      if (mounted) setState(() => _home = home);
    } on PortalException {
      if (mounted) setState(() => _failed = true);
    }
  }

  Future<void> _pickSection(String? slug) async {
    setState(() {
      _section = slug;
      _items = const [];
      _next = null;
    });
    if (slug != null) await _more();
  }

  Future<void> _more() async {
    if (_loadingMore) return;
    setState(() => _loadingMore = true);
    try {
      final page = await AppScope.of(context).api
          .articles(section: _section, after: _next);
      if (mounted) {
        setState(() {
          _items = [..._items, ...page.items];
          _next = page.next;
        });
      }
    } on PortalException {
      if (mounted) setState(() => _failed = true);
    } finally {
      if (mounted) setState(() => _loadingMore = false);
    }
  }

  Future<void> _search(String query) async {
    setState(() {
      _query = query;
      _searchFailed = false;
    });
    if (query.trim().length < 2) {
      setState(() => _results = null);
      return;
    }
    try {
      final found = await AppScope.of(context).api.search(query.trim());
      if (mounted && _query == query) setState(() => _results = found);
    } on PortalException {
      if (mounted) setState(() => _searchFailed = true);
    }
  }

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final home = _home;
    if (_failed && home == null) {
      return Scaffold(
        body: SafeArea(child: LoadFailed(onRetry: _loadHome)),
      );
    }
    if (home == null) return const Scaffold(body: Loading());
    return Scaffold(
      body: SafeArea(
        child: RefreshIndicator(
          onRefresh: () async {
            await _loadHome();
            await _pickSection(_section);
          },
          child: ListView(
            children: [
              Padding(
                padding: const EdgeInsets.fromLTRB(16, 12, 16, 0),
                child: Column(
                  children: [
                    Text(
                      home.name,
                      style: Theme.of(context).textTheme.headlineLarge
                          ?.copyWith(fontWeight: FontWeight.w800),
                    ),
                    if (home.tagline.isNotEmpty)
                      Text(
                        home.tagline,
                        style: const TextStyle(color: TiragemColors.ink2),
                      ),
                  ],
                ),
              ),
              Padding(
                padding: const EdgeInsets.all(16),
                child: SearchField(hint: t.searchHint, onChanged: _search),
              ),
              ..._body(context, home, t),
            ],
          ),
        ),
      ),
    );
  }

  List<Widget> _body(BuildContext context, Home home, AppLocalizations t) {
    if (_query.trim().length >= 2) {
      if (_searchFailed) return [LoadFailed(onRetry: () => _search(_query))];
      final results = _results;
      if (results == null) {
        return const [Padding(padding: EdgeInsets.all(32), child: Loading())];
      }
      if (results.isEmpty) {
        return [CenteredMessage(title: t.searchEmpty(_query.trim()), hint: '')];
      }
      return [for (final a in results) ArticleTile(article: a)];
    }
    final chips = SizedBox(
      height: 48,
      child: ListView(
        scrollDirection: Axis.horizontal,
        padding: const EdgeInsets.symmetric(horizontal: 12),
        children: [
          _chip(t.allSections, _section == null, () => _pickSection(null)),
          for (final s in home.sections)
            _chip(s.name, _section == s.slug, () => _pickSection(s.slug)),
        ],
      ),
    );
    if (_section == null) {
      if (home.lead == null) {
        return [
          chips,
          CenteredMessage(title: t.feedEmpty, hint: t.feedEmptyHint),
        ];
      }
      return [
        chips,
        ArticleTile(article: home.lead!, lead: true),
        const Divider(),
        for (final a in home.latest) ...[
          ArticleTile(article: a),
          const Divider(),
        ],
      ];
    }
    if (_items.isEmpty && !_loadingMore) {
      return [
        chips,
        CenteredMessage(title: t.feedEmpty, hint: t.feedEmptyHint),
      ];
    }
    return [
      chips,
      for (final a in _items) ...[ArticleTile(article: a), const Divider()],
      if (_loadingMore)
        const Padding(padding: EdgeInsets.all(16), child: Loading()),
      if (_next != null && !_loadingMore)
        Padding(
          padding: const EdgeInsets.all(16),
          child: OutlinedButton(onPressed: _more, child: Text(t.loadMore)),
        ),
    ];
  }

  Widget _chip(String label, bool selected, VoidCallback onTap) => Padding(
    padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 6),
    child: ChoiceChip(
      label: Text(label),
      selected: selected,
      onSelected: (_) => onTap(),
      showCheckmark: false,
      selectedColor: TiragemColors.sheet,
    ),
  );
}
