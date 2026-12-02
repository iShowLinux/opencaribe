import { seo } from '@/lib/seo';
import type { Metadata } from 'next';
import Link from 'next/link';
import { getLocale } from 'next-intl/server';
import type { Locale } from '@opencaribe/configuration';
import { Badge, Container, SectionTitle } from '@opencaribe/ui';
import { getT } from '@/lib/t';
import { listNewsChannels, listNewsCountries } from '@/lib/channels';
import { getHeadlineBoard } from '@/lib/headlines';
import { NewsArticleCard } from '@/components/NewsArticleCard';

type SearchParams = Record<string, string | string[] | undefined>;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return seo(t('news.title'), t('news.subtitle'));
}

export default async function NewsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const query = await searchParams;
  const rawCountry = typeof query.country === 'string' ? query.country : '';
  const locale = (await getLocale()) as Locale;
  const t = await getT();

  const rawCategory = typeof query.category === 'string' ? query.category : '';
  const channels = listNewsChannels({ country: rawCountry || undefined }).filter((channel) =>
    rawCategory ? channel.category === rawCategory : true,
  );
  const countries = listNewsCountries();
  const headlines = (await getHeadlineBoard()).slice(0, 6);
  const categories: Array<'news' | 'general' | 'music' | 'sports' | 'movies' | 'entertainment' | 'culture'> = ['news', 'general', 'music', 'sports', 'movies', 'entertainment', 'culture'];

  return (
    <Container className="py-10">
      <h1 className="text-3xl font-black tracking-tight text-navy-900 dark:text-navy-50">{t('news.title')}</h1>
      <div className="mt-4 flex gap-2">
        <Link href="/news" className="rounded-full bg-teal-600 px-3 py-1 text-sm font-medium text-white">{t('news.tabLive')}</Link>
        <Link href="/headlines" className="rounded-full bg-slate-100 px-3 py-1 text-sm font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">{t('news.tabHeadlines')}</Link>
      </div>
      <p className="mt-2 max-w-2xl text-slate-600 dark:text-slate-400">{t('news.subtitle')}</p>

      <div className="mt-6 flex flex-wrap gap-2" role="navigation" aria-label={t('news.channels')}>
        <Link
          href="/news"
          className={`rounded-full border px-3 py-1.5 text-sm font-medium ${!rawCountry ? 'border-teal-700 bg-teal-700 text-white' : 'border-slate-300 text-slate-700 hover:border-teal-500 dark:border-slate-700 dark:text-slate-200'}`}
        >
          {t('news.allCountries')}
        </Link>
        {countries.map((country) => (
          <Link
            key={country.code}
            href={`/news?country=${country.code}`}
            className={`rounded-full border px-3 py-1.5 text-sm font-medium ${rawCountry === country.code ? 'border-teal-700 bg-teal-700 text-white' : 'border-slate-300 text-slate-700 hover:border-teal-500 dark:border-slate-700 dark:text-slate-200'}`}
          >
            {country.name[locale]} ({country.count})
          </Link>
        ))}
      </div>

      <div className="mt-6 flex flex-wrap gap-2" role="navigation" aria-label={t('news.categoryLabel')}>
        <Link
          href={`/news${rawCountry ? `?country=${rawCountry}` : ''}`}
          className={`rounded-full border px-3 py-1.5 text-sm font-medium ${!rawCategory ? 'border-teal-700 bg-teal-700 text-white' : 'border-slate-300 text-slate-700 hover:border-teal-500 dark:border-slate-700 dark:text-slate-200'}`}
        >
          {t('news.catAll')}
        </Link>
        {categories.map((category) => {
          const params = new URLSearchParams();
          if (rawCountry) params.set('country', rawCountry);
          params.set('category', category);
          return (
            <Link
              key={category}
              href={`/news?${params.toString()}`}
              className={`rounded-full border px-3 py-1.5 text-sm font-medium ${rawCategory === category ? 'border-teal-700 bg-teal-700 text-white' : 'border-slate-300 text-slate-700 hover:border-teal-500 dark:border-slate-700 dark:text-slate-200'}`}
            >
              {t(`news.cat.${category}`)}
            </Link>
          );
        })}
      </div>

      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {channels.map((channel) => (
          <Link key={channel.id} href={`/news/${channel.id}`}>
            <div className="flex h-full flex-col gap-2 rounded-xl border border-slate-200 bg-white p-5 transition-colors hover:border-teal-500 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-start justify-between gap-3">
                <p className="font-bold text-navy-900 dark:text-navy-50">{channel.name}</p>
                {channel.enabled ? (
                  <Badge tone="danger">{t('news.live')}</Badge>
                ) : (
                  <Badge tone="neutral">{t('news.offlineBadge')}</Badge>
                )}
              </div>
              <p className="text-xs font-semibold uppercase tracking-wide text-teal-700 dark:text-teal-300">
                {channel.countryName[locale]} · {t(`news.cat.${channel.category}`)}
              </p>
              <p className="line-clamp-2 text-sm text-slate-600 dark:text-slate-400">{channel.note ?? channel.owner}</p>
              <p className="mt-auto text-xs text-slate-500 dark:text-slate-400">{channel.language}</p>
            </div>
          </Link>
        ))}
      </div>

      {channels.length === 0 && (
        <p className="mt-10 rounded-xl border border-dashed border-slate-300 p-10 text-center text-slate-600 dark:border-slate-700 dark:text-slate-400">
          {t('news.offlineBadge')}
        </p>
      )}

      <section className="mt-12">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <SectionTitle className="text-2xl">{t('news.headlinesTitle')}</SectionTitle>
          <Link href="/headlines" className="text-sm font-medium text-teal-700 hover:underline dark:text-teal-300">
            {t('news.headlinesAll')} →
          </Link>
        </div>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">{t('news.headlinesSubtitle')}</p>
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {headlines.map((article) => (
            <NewsArticleCard key={article.url} article={article} />
          ))}
        </div>
      </section>

      <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">{t('news.sourceNote')}</p>
    </Container>
  );
}
