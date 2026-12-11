class ArticlePhoto {
  const ArticlePhoto({
    required this.url,
    required this.alt,
    required this.caption,
    required this.credit,
    required this.focalX,
    required this.focalY,
  });

  factory ArticlePhoto.fromJson(Map<String, dynamic> json) => ArticlePhoto(
    url: json['url'] as String,
    alt: (json['alt'] as String?) ?? '',
    caption: (json['caption'] as String?) ?? '',
    credit: (json['credit'] as String?) ?? '',
    focalX: (json['focalX'] as num?)?.toInt() ?? 50,
    focalY: (json['focalY'] as num?)?.toInt() ?? 50,
  );

  /// Caminho relativo ao portal (`/media/…` ou `/demo/…`).
  final String url;
  final String alt;
  final String caption;
  final String credit;
  final int focalX;
  final int focalY;

  Map<String, dynamic> toJson() => {
    'url': url,
    'alt': alt,
    'caption': caption,
    'credit': credit,
    'focalX': focalX,
    'focalY': focalY,
  };
}

class Article {
  const Article({
    required this.id,
    required this.slug,
    required this.title,
    required this.dek,
    required this.body,
    required this.readMin,
    required this.categoryName,
    required this.categorySlug,
    required this.authorName,
    required this.publishedAt,
    required this.photo,
  });

  factory Article.fromJson(Map<String, dynamic> json) => Article(
    id: json['id'] as String,
    slug: json['slug'] as String,
    title: json['title'] as String,
    dek: (json['dek'] as String?) ?? '',
    body: json['body'] as String?,
    readMin: (json['readMin'] as num?)?.toInt() ?? 1,
    categoryName: json['categoryName'] as String?,
    categorySlug: json['categorySlug'] as String?,
    authorName: (json['authorName'] as String?) ?? '',
    publishedAt: (json['publishedAt'] as num?)?.toInt() ?? 0,
    photo: json['photo'] == null
        ? null
        : ArticlePhoto.fromJson(json['photo'] as Map<String, dynamic>),
  );

  final String id;
  final String slug;
  final String title;
  final String dek;

  /// Só vem preenchido ao abrir a matéria (a lista não carrega o texto).
  final String? body;
  final int readMin;
  final String? categoryName;
  final String? categorySlug;
  final String authorName;
  final int publishedAt;
  final ArticlePhoto? photo;

  Map<String, dynamic> toJson() => {
    'id': id,
    'slug': slug,
    'title': title,
    'dek': dek,
    'body': body,
    'readMin': readMin,
    'categoryName': categoryName,
    'categorySlug': categorySlug,
    'authorName': authorName,
    'publishedAt': publishedAt,
    'photo': photo?.toJson(),
  };
}

class Section {
  const Section({required this.slug, required this.name});

  factory Section.fromJson(Map<String, dynamic> json) =>
      Section(slug: json['slug'] as String, name: json['name'] as String);

  final String slug;
  final String name;
}

class ArticlePage {
  const ArticlePage({required this.items, required this.next});

  factory ArticlePage.fromJson(Map<String, dynamic> json) => ArticlePage(
    items: (json['items'] as List<dynamic>)
        .map((e) => Article.fromJson(e as Map<String, dynamic>))
        .toList(),
    next: json['next'] as String?,
  );

  final List<Article> items;
  final String? next;
}

class Home {
  const Home({
    required this.name,
    required this.tagline,
    required this.lead,
    required this.latest,
    required this.sections,
  });

  factory Home.fromJson(Map<String, dynamic> json) {
    final newsroom = json['newsroom'] as Map<String, dynamic>;
    final slots = json['slots'] as Map<String, dynamic>;
    final latest = (json['latest'] as List<dynamic>)
        .map((e) => Article.fromJson(e as Map<String, dynamic>))
        .toList();
    final lead = slots['manchete'] == null
        ? (latest.isEmpty ? null : latest.first)
        : Article.fromJson(slots['manchete'] as Map<String, dynamic>);
    return Home(
      name: newsroom['name'] as String,
      tagline: (newsroom['tagline'] as String?) ?? '',
      lead: lead,
      latest: latest.where((a) => a.id != lead?.id).toList(),
      sections: (json['categories'] as List<dynamic>)
          .map((e) => Section.fromJson(e as Map<String, dynamic>))
          .toList(),
    );
  }

  final String name;
  final String tagline;
  final Article? lead;
  final List<Article> latest;
  final List<Section> sections;
}
