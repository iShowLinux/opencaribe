import { COUNTRIES, COUNTRY_CODES } from '@opencaribe/configuration';

/**
 * Caribbean current-events headlines from United States news outlets.
 * Feeds are official publisher RSS endpoints; items are filtered to the
 * Caribbean basin (plus Venezuela) so the board stays on-topic.
 */
export interface FetchedArticle {
  outlet: string;
  title: string;
  url: string;
  country?: string;
  summary: string;
  imageUrl?: string;
  sourceUrl?: string;
  publishedAt: string;
}

interface FeedSource {
  outlet: string;
  url: string;
  /** Used to widen matching for regional outlets and to bucket headlines. */
  country?: string;
}

export const FEEDS: FeedSource[] = [
  { outlet: 'The New York Times', url: 'https://rss.nytimes.com/services/xml/rss/nyt/Americas.xml' },
  { outlet: 'The Washington Post', url: 'https://feeds.washingtonpost.com/rss/world' },
  { outlet: 'CBS News', url: 'https://www.cbsnews.com/latest/rss/world' },
  { outlet: 'NPR', url: 'https://feeds.npr.org/1004/rss' },
  { outlet: 'Caribbean Journal', url: 'https://caribjournal.com/feed/' },
  { outlet: 'Jamaica Observer', url: 'https://jamaicaobserver.com/feed', country: 'JM' },
  { outlet: 'The Nation (Barbados)', url: 'https://www.nationnews.com/feed/', country: 'BB' },
  { outlet: 'Dominican Today', url: 'https://dominicantoday.com/feed/', country: 'DO' },
  { outlet: 'Kaieteur News', url: 'https://kaieteurnewsonline.com/feed/', country: 'GY' },
  { outlet: 'Haiti Times', url: 'https://haititimes.com/feed/', country: 'HT' },
  { outlet: 'Breaking Belize News', url: 'https://breakingbelizenews.com/feed/', country: 'BZ' },
  { outlet: 'Noticel (Puerto Rico)', url: 'https://www.noticel.com/feed', country: 'PR' },
  { outlet: 'St. Lucia News Online', url: 'https://stlucianewsonline.com/feed/', country: 'LC' },
  { outlet: 'Antigua News Room', url: 'https://antigua.news/feed/', country: 'AG' },
];

const COUNTRY_WORDS: Record<string, string[]> = {
  JM: ['jamaica', 'kingston', 'montego'],
  BB: ['barbados', 'bridgetown'],
  DO: ['dominican', 'santo domingo', 'santiago de los'],
  GY: ['guyana', 'georgetown', 'demerara'],
  HT: ['haiti', 'port-au-prince', 'haitian'],
  BZ: ['belize', 'belmopan', 'belize city'],
  PR: ['puerto rico', 'san juan', 'puerto rican'],
  LC: ['saint lucia', 'st. lucia', 'castries'],
  VC: ['saint vincent', 'st. vincent', 'kingstown', 'grenadines'],
  AG: ['antigua', 'st. john', 'barbuda'],
  TT: ['trinidad', 'tobago', 'port of spain', 'chaguanas'],
  VE: ['venezuela', 'caracas', 'maracaibo'],
  BS: ['bahamas', 'nassau'],
  CU: ['cuba', 'havana', 'cuban'],
  SR: ['suriname', 'paramaribo'],
};

const KEYWORDS = [
  'caribbean', 'haiti', 'cuba', 'jamaica', 'dominican', 'puerto rico', 'trinidad',
  'tobago', 'bahamas', 'guyana', 'barbados', 'belize', 'grenada', 'saint lucia',
  'st. lucia', 'saint vincent', 'antigua', 'dominica', 'st. kitts', 'nevis',
  'virgin islands', 'venezuela', 'caricom', 'havana', 'port-au-prince', 'kingston',
];

function decode(value: string): string {
  return value
    .replace(/<!\[CDATA\[(.+?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&apos;/g, "'")
    .replace(/<[^>]+>/g, '')
    .trim();
}

function attr(tag: string, name: string): string {
  const marker = `${name}="`;
  const start = tag.indexOf(marker);
  if (start === -1) return '';
  const value = tag.slice(start + marker.length);
  const end = value.indexOf('"');
  return end === -1 ? '' : value.slice(0, end);
}

/** Reads an Open Graph/Twitter image from a page's meta tags. */
export function extractOgImage(html: string): string | undefined {
  const tags = html.split('<meta').slice(1);
  for (const raw of tags) {
    const tag = '<meta' + raw.split('>')[0] + '>';
    const kind = attr(tag, 'property') || attr(tag, 'name');
    if (kind !== 'og:image' && kind !== 'twitter:image') continue;
    const url = httpUrl(attr(tag, 'content'));
    if (url) return url;
  }
  return undefined;
}

/** Google's RSS redirect pages expose a 300px variant; ask for the original. */
function normalizeImageUrl(url: string): string {
  return url.includes('googleusercontent.com') ? url.replace(/=s\d+(-w\d+)?$/, '=s0') : url;
}

function httpUrl(value: string | undefined): string | undefined {
  if (!value) return undefined;
  const url = decode(value).trim();
  return /^https?:\/\//i.test(url) ? normalizeImageUrl(url) : undefined;
}

/**
 * Pulls the first usable image for an RSS item. Prefers explicit media tags,
 * then an image enclosure, a bare `<image>` element, and finally the first
 * `<img src>` inside the description/content payload. Returns undefined when
 * the item carries no image so the UI can render a placeholder.
 */
export function extractArticleImage(item: string): string | undefined {
  const mediaTag = item.split('<media:content')[1];
  if (mediaTag) {
    const tag = '<media:content' + mediaTag.split('>')[0] + '>';
    const url = httpUrl(attr(tag, 'url'));
    if (url) return url;
  }
  const thumbnail = item.split('<media:thumbnail')[1];
  if (thumbnail) {
    const tag = '<media:thumbnail' + thumbnail.split('>')[0] + '>';
    const url = httpUrl(attr(tag, 'url'));
    if (url) return url;
  }
  const enclosure = item.split('<enclosure')[1];
  if (enclosure) {
    const tag = '<enclosure' + enclosure.split('>')[0] + '>';
    const type = attr(tag, 'type');
    if (!type || type.startsWith('image/')) {
      const url = httpUrl(attr(tag, 'url'));
      if (url) return url;
    }
  }
  const bare = ((item.split('<image>')[1] ?? '').split('</image>')[0] ?? '').trim();
  const bareUrl = httpUrl(bare);
  if (bareUrl) return bareUrl;
  const html = (item.split('<content:encoded>')[1] ?? item.split('<description>')[1] ?? '').split(/<\/(content:encoded|description)>/)[0] ?? '';
  // Description bodies are entity-escaped, so unescape before looking for tags.
  const unescaped = html
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&');
  const img = unescaped.split('<img')[1];
  if (img) {
    const tag = '<img' + img.split('>')[0] + '>';
    const url = httpUrl(attr(tag, 'src'));
    if (url) return url;
  }
  return undefined;
}

async function fetchFeed(outlet: string, url: string, country?: string): Promise<FetchedArticle[]> {
  try {
    let response = await fetch(url, { signal: AbortSignal.timeout(6000) });
    if (response.status === 429) {
      await new Promise((resolve) => setTimeout(resolve, 1500));
      response = await fetch(url, { signal: AbortSignal.timeout(6000) });
    }
    if (!response.ok) {
      console.warn(`[headlines] ${outlet} HTTP ${response.status}`);
      return [];
    }
    const xml = await response.text();
    const blocks = xml.split('<item>').slice(1).map((part) => part.split('</item>')[0] ?? '');
    if (blocks.length === 0) console.warn(`[headlines] ${outlet} parsed 0 items (len ${xml.length})`);
    const pick = (block: string, tag: string) => ((block.split(`<${tag}>`)[1] ?? '').split(`</${tag}>`)[0] ?? '').trim();
    const articles: FetchedArticle[] = [];
    for (const block of blocks.slice(0, 40)) {
      const body = block ?? '';
      const title = decode(pick(body, 'title'));
      const link = pick(body, 'link');
      const description = decode(pick(body, 'description') || pick(body, 'summary'));
      const date = pick(body, 'pubDate') || pick(body, 'dc:date');
      if (!title || !link) continue;
      // Regional outlets: always carry their three latest stories (they are
      // country-specific by nature) plus any keyword-matching item. Global
      // outlets stay keyword-filtered.
      const countrySpecific = Boolean(country);
      const accepted = matches(`${title} ${description}`, country) || (countrySpecific && articles.length < 3);
      if (!accepted) continue;
      const published = Date.parse(date) > 0 ? new Date(date).toISOString() : new Date().toISOString();
      const source = title.includes(' - ') ? title.slice(title.lastIndexOf(' - ') + 3).trim() : outlet;
      const cleanTitle = source !== outlet ? title.slice(0, title.lastIndexOf(' - ')).trim() : title;
      const sourceTag = body.split('<source')[1];
      const sourceUrl = sourceTag ? attr('<source' + sourceTag.split('>')[0] + '>', 'url') : '';
      articles.push({ outlet: source, title: cleanTitle, url: link, country, summary: description.slice(0, 280), imageUrl: extractArticleImage(body), sourceUrl: sourceUrl || undefined, publishedAt: published });
      if (articles.length >= 5) break;
    }
    return articles;
  } catch (error) {
    console.warn(`[headlines] ${outlet} failed: ${error instanceof Error ? error.message : 'unknown'}`);
    return [];
  }
}

function matches(text: string, country?: string): boolean {
  const haystack = text.toLowerCase();
  if (KEYWORDS.some((keyword) => haystack.includes(keyword))) return true;
  if (country) {
    return (COUNTRY_WORDS[country] ?? []).some((word) => haystack.includes(word));
  }
  return false;
}

async function fetchPageImage(url: string): Promise<string | undefined> {
  // Google News redirect pages only expose the Google News logo as og:image.
  try {
    if (new URL(url).hostname === 'news.google.com') return undefined;
  } catch {
    return undefined;
  }
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(2000) });
    if (!response.ok) return undefined;
    return extractOgImage(await response.text());
  } catch {
    return undefined;
  }
}

/**
 * Google News items carry no media tag, so the top of the board is mostly
 * text. Fetch Open Graph images for a bounded number of imageless stories so
 * the first screen has photos without crawling the whole board.
 */
export async function enrichArticleImages(articles: FetchedArticle[], limit = 12): Promise<void> {
  const targets = articles.filter((article) => !article.imageUrl).slice(0, limit);
  for (let index = 0; index < targets.length; index += 6) {
    const batch = targets.slice(index, index + 6);
    await Promise.all(batch.map(async (article) => {
      const image = await fetchPageImage(article.url);
      if (image) article.imageUrl = image;
    }));
    if (index + 6 < targets.length) await new Promise((resolve) => setTimeout(resolve, 300));
  }
}

export async function fetchCaribbeanHeadlines(): Promise<FetchedArticle[]> {
  const perFeed: Array<{ outlet: string; count: number }> = [];
  // Per-market Google News feeds: reachable from serverless and always fresh,
  // they guarantee every island/country has current coverage.
  const googleFeeds: FeedSource[] = COUNTRY_CODES.map((code) => ({
    outlet: COUNTRIES[code].displayName,
    url: `https://news.google.com/rss/search?q=${encodeURIComponent(COUNTRIES[code].displayName)}&hl=en-US&gl=US&ceid=US:en`,
    country: code,
  }));
  // Concurrency pool: bursting 40+ simultaneous fetches exhausts serverless
  // sockets and every request hangs. Small batches stay reliable.
  const allFeeds = [...FEEDS, ...googleFeeds];
  const results: FetchedArticle[][] = [];
  const perCountry = new Map<string, number>();
  for (let index = 0; index < allFeeds.length; index += 5) {
    const batch = allFeeds.slice(index, index + 5);
    const settled = await Promise.all(
      batch.map(async (feed) => {
        const articles = await fetchFeed(feed.outlet, feed.url, feed.country);
        perFeed.push({ outlet: feed.outlet, count: articles.length });
        if (feed.country) {
          perCountry.set(feed.country, (perCountry.get(feed.country) ?? 0) + articles.length);
        }
        return articles;
      }),
    );
    results.push(...settled);
    if (index + 5 < allFeeds.length) await new Promise((resolve) => setTimeout(resolve, 600));
  }

  // Bing News covers markets Google rate-limited or missed (one top story each).
  const bingOnly = COUNTRY_CODES.filter((code) => (perCountry.get(code) ?? 0) === 0);
  for (const code of bingOnly) {
    const term = encodeURIComponent(COUNTRIES[code].displayName);
    const articles = await fetchFeed(COUNTRIES[code].displayName, `https://www.bing.com/news/search?q=${term}&format=rss`, code);
    perFeed.push({ outlet: `${COUNTRIES[code].displayName} (Bing)`, count: articles.length });
    results.push(articles);
  }

  const deduped = new Map<string, FetchedArticle>();
  for (const article of results.flat()) {
    if (!deduped.has(article.url)) deduped.set(article.url, article);
  }
  const flat = [...deduped.values()].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt)).slice(0, 200);
  await enrichArticleImages(flat);
  (globalThis as Record<string, unknown>).__headlineFeeds = { count: flat.length, perFeed };
  return flat;
}
