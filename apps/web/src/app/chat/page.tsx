import { notFound } from 'next/navigation';
import {Card, Container} from '@opencaribe/ui';
import { getCurrentUser } from '@/lib/session';
import { getT } from '@/lib/t';
import Link from 'next/link';
import { ChatRoom } from '@/components/ChatRoom';

export default async function ChatPage() {
  const t = await getT();
  const user = await getCurrentUser();
  if (!user) notFound();

  return (
    <Container className="max-w-2xl py-12">
      <h1 className="text-3xl font-black tracking-tight text-navy-900 dark:text-navy-50">{t('chat.title')}</h1>
      <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">{t('chat.subtitle')} <Link href="/messages" className="font-medium text-teal-700 hover:underline dark:text-teal-300">{t('chat.toInbox')}</Link></p>
      <Card className="mt-6 p-5">
        <ChatRoom />
      </Card>
    </Container>
  );
}
