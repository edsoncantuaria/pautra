import 'package:flutter/material.dart';

import '../app_scope.dart';
import '../data/models.dart';
import '../l10n/app_localizations.dart';
import '../theme.dart';
import 'article_screen.dart';

/// Foto no recorte 3:2 com o ponto focal marcado no painel.
class ArticlePhotoView extends StatelessWidget {
  const ArticlePhotoView({super.key, required this.photo});

  final ArticlePhoto photo;

  @override
  Widget build(BuildContext context) {
    final api = AppScope.of(context).api;
    return AspectRatio(
      aspectRatio: 3 / 2,
      child: Image.network(
        api.resolve(photo.url),
        fit: BoxFit.cover,
        alignment: Alignment(photo.focalX / 50 - 1, photo.focalY / 50 - 1),
        semanticLabel: photo.alt.isEmpty ? photo.caption : photo.alt,
        errorBuilder: (_, _, _) => const ColoredBox(color: TiragemColors.rule),
      ),
    );
  }
}

class ArticleTile extends StatelessWidget {
  const ArticleTile({super.key, required this.article, this.lead = false});

  final Article article;
  final bool lead;

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final text = Theme.of(context).textTheme;
    return InkWell(
      onTap: () => Navigator.of(context).push(
        MaterialPageRoute<void>(
          builder: (_) => ArticleScreen(preview: article),
        ),
      ),
      child: Padding(
        padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            if (article.photo != null) ...[
              ArticlePhotoView(photo: article.photo!),
              const SizedBox(height: 10),
            ],
            if (article.categoryName != null)
              Text(
                article.categoryName!.toUpperCase(),
                style: text.labelMedium?.copyWith(
                  color: TiragemColors.ruby,
                  fontWeight: FontWeight.w700,
                  letterSpacing: 1.2,
                ),
              ),
            const SizedBox(height: 4),
            Text(
              article.title,
              style: (lead ? text.headlineMedium : text.titleLarge)?.copyWith(
                fontWeight: FontWeight.w700,
                height: 1.15,
              ),
            ),
            if (article.dek.isNotEmpty) ...[
              const SizedBox(height: 6),
              Text(
                article.dek,
                style: text.bodyMedium?.copyWith(
                  color: TiragemColors.ink2,
                  fontStyle: FontStyle.italic,
                ),
                maxLines: 3,
                overflow: TextOverflow.ellipsis,
              ),
            ],
            const SizedBox(height: 6),
            Text(
              t.readMinutes(article.readMin),
              style: text.labelMedium?.copyWith(color: TiragemColors.ink2),
            ),
          ],
        ),
      ),
    );
  }
}
