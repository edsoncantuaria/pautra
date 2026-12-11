import 'package:flutter/material.dart';
import 'package:share_plus/share_plus.dart';

import '../app_scope.dart';
import '../data/models.dart';
import '../data/portal_api.dart';
import '../data/reading.dart';
import '../l10n/app_localizations.dart';
import '../theme.dart';
import 'article_tile.dart';
import 'body_view.dart';
import 'states.dart';

/// Abre a matéria: busca no portal, guarda cópia para ler offline e cai nela quando não há internet.
class ArticleScreen extends StatefulWidget {
  const ArticleScreen({super.key, required this.preview});

  final Article preview;

  @override
  State<ArticleScreen> createState() => _ArticleScreenState();
}

class _ArticleScreenState extends State<ArticleScreen> {
  Article? _article;
  bool _offline = false;
  bool _gone = false;
  bool _failed = false;
  bool _saved = false;
  bool _started = false;

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    if (_started) return;
    _started = true;
    _saved = AppScope.of(context).store.isSaved(widget.preview.slug);
    _load();
  }

  Future<void> _load() async {
    final services = AppScope.of(context);
    setState(() {
      _failed = false;
      _gone = false;
    });
    try {
      final fresh = await services.api.article(widget.preview.slug);
      await services.store.cacheArticle(fresh);
      if (mounted) setState(() => _article = fresh);
    } on PortalException catch (e) {
      final cached = services.store.cachedArticle(widget.preview.slug);
      if (!mounted) return;
      setState(() {
        if (e.notFound) {
          _gone = true;
        } else if (cached != null) {
          _article = cached;
          _offline = true;
        } else {
          _failed = true;
        }
      });
    }
  }

  Future<void> _share(Article article) {
    final services = AppScope.of(context);
    final link = services.api.resolve(
      '/j/${services.config.newsroom}/materia/${article.slug}',
    );
    return SharePlus.instance.share(
      ShareParams(text: '${article.title}\n$link'),
    );
  }

  Future<void> _toggleSaved() async {
    final article = _article;
    if (article == null) return;
    final store = AppScope.of(context).store;
    await store.setSaved(article, saved: !_saved);
    if (mounted) setState(() => _saved = !_saved);
  }

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final article = _article;
    return Scaffold(
      appBar: AppBar(
        actions: [
          if (article != null) ...[
            IconButton(
              tooltip: _saved ? t.unsave : t.save,
              icon: Icon(_saved ? Icons.bookmark : Icons.bookmark_border),
              onPressed: _toggleSaved,
            ),
            IconButton(
              tooltip: t.share,
              icon: const Icon(Icons.ios_share),
              onPressed: () => _share(article),
            ),
          ],
        ],
      ),
      body: _gone
          ? CenteredMessage(title: t.articleUnavailable, hint: '')
          : _failed
          ? LoadFailed(onRetry: _load)
          : article == null
          ? const Loading()
          : _content(context, article, t),
    );
  }

  Widget _content(BuildContext context, Article article, AppLocalizations t) {
    final text = Theme.of(context).textTheme;
    final minutes = article.body == null
        ? article.readMin
        : readMinutes(wordsOf(article.body!));
    return ListView(
      children: [
        if (_offline)
          Container(
            color: TiragemColors.sheet,
            padding: const EdgeInsets.all(12),
            child: Text(t.offlineBanner),
          ),
        if (article.photo != null) ArticlePhotoView(photo: article.photo!),
        if (article.photo != null &&
            (article.photo!.caption.isNotEmpty ||
                article.photo!.credit.isNotEmpty))
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 6, 16, 0),
            child: Text(
              [
                article.photo!.caption,
                article.photo!.credit,
              ].where((s) => s.isNotEmpty).join(' · '),
              style: text.labelMedium?.copyWith(color: TiragemColors.ink2),
            ),
          ),
        Padding(
          padding: const EdgeInsets.all(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              if (article.categoryName != null)
                Text(
                  article.categoryName!.toUpperCase(),
                  style: text.labelMedium?.copyWith(
                    color: TiragemColors.ruby,
                    fontWeight: FontWeight.w700,
                    letterSpacing: 1.2,
                  ),
                ),
              const SizedBox(height: 6),
              Text(
                article.title,
                style: text.headlineMedium?.copyWith(
                  fontWeight: FontWeight.w700,
                  height: 1.12,
                ),
              ),
              const SizedBox(height: 8),
              if (article.dek.isNotEmpty)
                Text(
                  article.dek,
                  style: text.titleMedium?.copyWith(
                    fontStyle: FontStyle.italic,
                    color: TiragemColors.ink2,
                  ),
                ),
              const SizedBox(height: 10),
              Text(
                [
                  if (article.authorName.isNotEmpty) t.by(article.authorName),
                  t.readMinutes(minutes),
                ].join(' · '),
                style: text.labelLarge?.copyWith(color: TiragemColors.ink2),
              ),
              const Divider(height: 28),
              if (article.body != null) BodyView(body: article.body!),
            ],
          ),
        ),
      ],
    );
  }
}
