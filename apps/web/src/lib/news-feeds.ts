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

async function fetchFeed(outlet: string, url: string, country?: string): Promise<FetchedArticle[]> {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(6000), headers: { 'user-agent': 'Mozilla/5.0 (compatible; OpenCaribe/1.0)', accept: 'application/rss+xml, application/xml, text/xml, */*' } });
    if (!response.ok) {
      console.warn(`[headlines] ${outlet} HTTP ${response.status}`);
      return [];
    }
    const xml = await response.text();
    const items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)];
    if (items.length === 0) console.warn(`[headlines] ${outlet} parsed 0 items (len ${xml.length})`);
    const articles: FetchedArticle[] = [];
    for (const item of items.slice(0, 40)) {
      const block = item[1] ?? '';
      const pick = (tag: string) => {
        const match = new RegExp(`<${tag}>([\s\S]*?)</${tag}>`).exec(block);
        return match ? decode(match[1] ?? '') : '';
      };
      const title = pick('title');
      const link = pick('link');
      const description = pick('description') || pick('summary');
      const date = pick('pubDate') || pick('dc:date');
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
      articles.push({ outlet: source, title: cleanTitle, url: link, country, summary: description.slice(0, 280), publishedAt: published });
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
  for (let index = 0; index < allFeeds.length; index += 6) {
    const batch = allFeeds.slice(index, index + 6);
    const settled = await Promise.all(
      batch.map(async (feed) => {
        const articles = await fetchFeed(feed.outlet, feed.url, feed.country);
        perFeed.push({ outlet: feed.outlet, count: articles.length });
        return articles;
      }),
    );
    results.push(...settled);
  }
  const flat = results.flat().sort((a, b) => b.publishedAt.localeCompare(a.publishedAt)).slice(0, 80);
  (globalThis as Record<string, unknown>).__headlineFeeds = { count: flat.length, perFeed };
  return flat;
}
