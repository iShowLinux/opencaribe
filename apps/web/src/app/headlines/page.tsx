import { seo } from '@/lib/seo';
import type { Metadata } from 'next';
import Link from 'next/link';
import { Container } from '@opencaribe/ui';
import { getHeadlineBoard } from '@/lib/headlines';
import { getT } from '@/lib/t';
import { NewsArticleCard } from '@/components/NewsArticleCard';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return seo(t('headlines.title'), t('headlines.subtitle'));
}

export default async function HeadlinesPage() {
  const t = await getT();
  const articles = await getHeadlineBoard();

  return (
    <Container className="py-12">
      <h1 className="text-3xl font-black tracking-tight text-navy-900 dark:text-navy-50">{t('headlines.title')}</h1>
      <p className="mt-2 max-w-2xl text-sm text-slate-600 dark:text-slate-400">{t('headlines.subtitle')}</p>

      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {articles.map((article) => (
          <NewsArticleCard key={article.url} article={article} />
        ))}
      </div>
      {articles.length === 0 && <p className="mt-8 text-sm text-slate-600 dark:text-slate-400">{t('headlines.empty')}</p>}
      <p className="mt-8 text-xs text-slate-500">
        <Link href="/news" className="font-medium text-teal-700 hover:underline dark:text-teal-300">← {t('nav.news')}</Link>
      </p>
    </Container>
  );
}
