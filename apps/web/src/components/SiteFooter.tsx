import Link from 'next/link';
import { COUNTRIES, COUNTRY_CODES } from '@opencaribe/configuration';
import { Container } from '@opencaribe/ui';
import { BrandMark } from './BrandMark';
import { getT } from '@/lib/t';

const INFO_LINKS = [
  { slug: 'about', key: 'legal.about' },
  { slug: 'safety', key: 'legal.safety' },
  { slug: 'guidelines', key: 'legal.guidelines' },
  { slug: 'privacy', key: 'legal.privacy' },
  { slug: 'terms', key: 'legal.terms' },
  { slug: 'opensource', key: 'legal.opensource' },
];

const PLATFORM_LINKS: Array<{ href: string; key: string }> = [
  { href: '/post', key: 'nav.post' },
  { href: '/browse', key: 'nav.browse' },
  { href: '/account', key: 'nav.account' },
  { href: '/messages', key: 'nav.messages' },
  { href: '/chat', key: 'nav.liveChat' },
  { href: '/community', key: 'nav.community' },
  { href: '/payments', key: 'nav.payments' },
  { href: '/shipping', key: 'shipping.title' },
];

const RESOURCE_LINKS: Array<{ href: string; key: string }> = [
  { href: '/news', key: 'news.title' },
  { href: '/headlines', key: 'headlines.title' },
  ...INFO_LINKS.map((item) => ({ href: `/info/${item.slug}`, key: item.key })),
];

export async function SiteFooter() {
  const t = await getT();
  return (
    <footer className="mt-20 bg-navy-950 text-navy-100">
      <Container className="py-14">
        <div className="grid gap-10 md:grid-cols-[1.4fr_1.8fr_1fr_1fr]">
          <div>
            <div className="flex items-center gap-3">
              <BrandMark size={44} />
              <span className="text-xl font-black tracking-tight text-white">OpenCaribe</span>
            </div>
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-navy-200">{t('footer.tagline')}</p>
            <p className="mt-4 inline-block rounded-full border border-teal-400/40 bg-teal-400/10 px-3 py-1 text-xs font-semibold text-teal-300">
              {t('footer.marketCount', { count: COUNTRY_CODES.length })}
            </p>
          </div>

          <nav aria-label={t('footer.markets')}>
            <h3 className="text-xs font-bold uppercase tracking-widest text-teal-300">{t('footer.markets')}</h3>
            <ul className="mt-4 columns-1 gap-6 text-sm sm:columns-2">
              {[...COUNTRY_CODES]
                .sort((a, b) => COUNTRIES[a].displayName.localeCompare(COUNTRIES[b].displayName))
                .map((code) => (
                  <li key={code} className="mb-2 break-inside-avoid">
                    <Link href={`/${code.toLowerCase()}`} className="text-navy-100 transition-colors hover:text-teal-300">
                      {COUNTRIES[code].displayName}
                    </Link>
                  </li>
                ))}
            </ul>
          </nav>

          <nav aria-label={t('footer.platform')}>
            <h3 className="text-xs font-bold uppercase tracking-widest text-teal-300">{t('footer.platform')}</h3>
            <ul className="mt-4 space-y-2 text-sm">
              {PLATFORM_LINKS.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="text-navy-100 transition-colors hover:text-teal-300">
                    {t(link.key)}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>

          <nav aria-label={t('footer.resources')}>
            <h3 className="text-xs font-bold uppercase tracking-widest text-teal-300">{t('footer.resources')}</h3>
            <ul className="mt-4 space-y-2 text-sm">
              {RESOURCE_LINKS.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="text-navy-100 transition-colors hover:text-teal-300">
                    {t(link.key)}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>

        <div className="mt-12 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-6 text-xs text-navy-200">
          <p>{t('footer.rights')}</p>
          <p className="text-navy-300">MIT License · Open source on GitHub · {t('footer.tagline')}</p>
        </div>
      </Container>
    </footer>
  );
}
