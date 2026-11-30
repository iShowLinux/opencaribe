import { seo } from '@/lib/seo';
import type { Metadata } from 'next';
import { AccountDashboard } from '@/components/AccountDashboard';
import { getT } from '@/lib/t';

/** Dashboard across every market the member uses. */
export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  return seo(t('dashboard.title'), 'Your OpenCaribe dashboard: listings, offers, purchases, reviews and wallet.');
}

export default function AccountPage() {
  return <AccountDashboard />;
}
