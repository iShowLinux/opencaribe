import { Badge, Card } from '@opencaribe/ui';

export interface NewsArticleCardData {
  title: string;
  url: string;
  outlet: string;
  summary?: string;
  imageUrl?: string;
  sourceUrl?: string;
  publishedAt: string;
}

/** Publisher favicon used when a story has no photo of its own. */
function publisherFavicon(article: NewsArticleCardData): string | undefined {
  for (const candidate of [article.sourceUrl, article.url]) {
    if (!candidate) continue;
    try {
      const host = new URL(candidate).hostname;
      if (!host || host === 'news.google.com') continue;
      return `https://www.google.com/s2/favicons?domain=${host}&sz=128`;
    } catch {
      /* not a usable URL */
    }
  }
  return undefined;
}

/**
 * Headline card with an optional thumbnail. Stories without an image render a
 * labelled placeholder so the grid keeps its rhythm instead of dropping cards.
 */
export function NewsArticleCard({ article }: { article: NewsArticleCardData }) {
  const favicon = article.imageUrl ? undefined : publisherFavicon(article);
  return (
    <Card className="flex h-full flex-col overflow-hidden p-0">
      <div className="relative aspect-[16/9] w-full overflow-hidden bg-slate-100 dark:bg-slate-800">
        {article.imageUrl ? (
          /* eslint-disable-next-line @next/next/no-img-element -- feed images come from many outlet CDNs, a plain img keeps the board dependency-free */
          <img
            src={article.imageUrl}
            alt={article.title}
            loading="lazy"
            className="h-full w-full object-cover"
          />
        ) : favicon ? (
          <div className="grid h-full w-full place-items-center">
            {/* eslint-disable-next-line @next/next/no-img-element -- publisher favicon fallback */}
            <img
              src={favicon}
              alt=""
              aria-hidden="true"
              loading="lazy"
              className="h-12 w-12 rounded-lg"
            />
          </div>
        ) : (
          <div aria-hidden="true" className="grid h-full w-full place-items-center text-3xl">
            📰
          </div>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <div className="flex items-center justify-between gap-3">
          <Badge tone="neutral">{article.outlet}</Badge>
          <span className="text-xs text-slate-500">{new Date(article.publishedAt).toLocaleDateString()}</span>
        </div>
        <a
          href={article.url}
          target="_blank"
          rel="noreferrer"
          className="font-semibold text-navy-900 hover:text-teal-700 hover:underline dark:text-navy-50 dark:hover:text-teal-300"
        >
          {article.title} ↗
        </a>
        {article.summary && (
          <p className="line-clamp-3 text-sm text-slate-600 dark:text-slate-400">{article.summary}</p>
        )}
      </div>
    </Card>
  );
}
