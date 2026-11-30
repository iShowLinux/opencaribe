import { seo } from '@/lib/seo';
import type { Metadata } from 'next';
import { SellerProfile } from '@/components/SellerProfile';
import { getUserById } from '@/lib/store';

/** Public seller profile across all markets. */
export async function generateMetadata({ params }: { params: Promise<{ userId: string }> }): Promise<Metadata> {
  const { userId } = await params;
  const seller = await getUserById(userId);
  if (!seller) return seo('Seller profile — OpenCaribe', 'Public seller profile on OpenCaribe.');
  return seo(`${seller.name} — seller profile`, `${seller.name}'s active listings and reviews on OpenCaribe.`);
}

export default async function GlobalSellerProfilePage({ params }: { params: Promise<{ userId: string }> }) {
  const { userId } = await params;
  return <SellerProfile userId={userId} />;
}
