import { enabledSocialProviders } from '@opencaribe/authentication';
import { AuthForm } from '@/components/AuthForm';

type SearchParams = Record<string, string | string[] | undefined>;

export default async function LoginPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const query = await searchParams;
  const error = typeof query.error === 'string' ? query.error : '';
  const configured = Boolean(process.env.DATABASE_URL && process.env.BETTER_AUTH_SECRET);
  return <AuthForm mode="login" configured={configured} socialProviders={enabledSocialProviders()} initialError={error} />;
}
