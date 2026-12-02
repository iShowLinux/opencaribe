import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import { and, asc, desc, eq, inArray, isNull, ne, sql } from 'drizzle-orm';
import { getDb, schema } from '@opencaribe/database';
import type { LocalMessage, LocalOrder, LocalRating, LocalThread, LocalUser, SellerStats , LocalOffer , LocalForumThread, LocalForumReply , LocalChatMessage, LocalNewsArticle } from './local-store';
import { isAdminEmail } from './admin';

/**
 * PostgreSQL implementation of the demo store API. Used when DATABASE_URL is
 * configured; `lib/store.ts` picks this or the JSON/memory implementation so
 * every caller stays storage-agnostic.
 */

type UserRow = typeof schema.users.$inferSelect;
type ThreadRow = typeof schema.messageThreads.$inferSelect;

function newId(prefix: string): string {
  return `${prefix}_${randomBytes(12).toString('hex')}`;
}

function toLocalUser(row: UserRow): LocalUser {
  return {
    id: row.id,
    email: row.email ?? '',
    name: row.name ?? '',
    // Credential material lives in the accounts table; callers never need it here.
    passwordHash: '',
    salt: '',
    walletAddress: row.walletAddress ?? undefined,
    role: row.role === 'admin' || row.role === 'moderator' ? row.role : 'user',
    banned: row.banned === true,
    whatsapp: row.whatsapp ?? undefined,
    createdAt: row.createdAt.toISOString(),
  };
}

function hashPassword(password: string, salt: string): string {
  return scryptSync(password, salt, 64).toString('hex');
}

/** Synthetic user rows keep the listings.seller_id foreign key valid for wallet/anonymous sellers. */
export async function ensureSellerUser(key: string): Promise<void> {
  const db = getDb();
  const existing = await db
    .select({ id: schema.users.id })
    .from(schema.users)
    .where(eq(schema.users.id, key))
    .limit(1);
  if (existing[0]) return;

  const email = `seller+${encodeURIComponent(key)}@opencaribe.invalid`;
  const name = key.startsWith('wallet:')
    ? `${key.slice(7, 13)}…${key.slice(-4)}`
    : 'Marketplace seller';
  try {
    const walletAddress = key.startsWith('wallet:') ? key.slice(7) : null;
    await db.insert(schema.users).values({ id: key, email, name, walletAddress });
  } catch {
    // Another request created it first; safe to continue.
  }
}

export async function findUserByEmail(email: string): Promise<LocalUser | undefined> {
  const normalized = email.trim().toLowerCase();
  const rows = await getDb()
    .select()
    .from(schema.users)
    .where(eq(schema.users.email, normalized))
    .limit(1);
  return rows[0] ? toLocalUser(rows[0]) : undefined;
}

function isUniqueViolation(error: unknown): boolean {
  const candidate = error as { code?: string; message?: string; cause?: { code?: string; message?: string } } | null;
  const messages = [candidate?.message ?? '', candidate?.cause?.message ?? ''];
  return candidate?.code === '23505' || candidate?.cause?.code === '23505' || messages.some((m) => /duplicate key|unique/i.test(m));
}

export async function createUser(input: { name: string; email: string; password: string }): Promise<LocalUser> {
  const db = getDb();
  const email = input.email.trim().toLowerCase();
  const id = newId('user');
  const salt = randomBytes(16).toString('hex');

  try {
    await db.insert(schema.users).values({ id, email, name: input.name.trim(), role: isAdminEmail(email) ? 'admin' : 'user' });
  } catch (error) {
    if (isUniqueViolation(error)) throw new Error('EMAIL_TAKEN');
    throw error;
  }

  await db.insert(schema.accounts).values({
    id: newId('acc'),
    userId: id,
    accountId: id,
    providerId: 'credential',
    password: `${salt}:${hashPassword(input.password, salt)}`,
  });

  const user = await findUserByEmail(email);
  if (!user) throw new Error('USER_NOT_CREATED');
  return user;
}

export async function verifyUser(email: string, password: string): Promise<LocalUser | undefined> {
  const user = await findUserByEmail(email);
  if (!user) return undefined;

  const rows = await getDb()
    .select()
    .from(schema.accounts)
    .where(and(eq(schema.accounts.userId, user.id), eq(schema.accounts.providerId, 'credential')))
    .limit(1);
  const stored = rows[0]?.password;
  if (!stored) return undefined;

  const [salt, expectedHash] = stored.split(':');
  if (!salt || !expectedHash) return undefined;
  const candidate = Buffer.from(hashPassword(password, salt), 'hex');
  const expected = Buffer.from(expectedHash, 'hex');
  if (candidate.length !== expected.length || !timingSafeEqual(candidate, expected)) return undefined;
  return user;
}

export async function createSession(userId: string): Promise<{ token: string; userId: string; expiresAt: string }> {
  const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
  const token = randomBytes(32).toString('hex');
  await getDb().insert(schema.sessions).values({
    id: newId('session'),
    userId,
    token,
    expiresAt,
  });
  return { token, userId, expiresAt: expiresAt.toISOString() };
}

export async function getUserBySession(token: string | undefined): Promise<LocalUser | undefined> {
  if (!token) return undefined;
  const db = getDb();
  const rows = await db
    .select({ user: schema.users, session: schema.sessions })
    .from(schema.sessions)
    .innerJoin(schema.users, eq(schema.users.id, schema.sessions.userId))
    .where(eq(schema.sessions.token, token))
    .limit(1);
  const row = rows[0];
  if (!row) return undefined;
  if (row.session.expiresAt.getTime() < Date.now()) {
    await db.delete(schema.sessions).where(eq(schema.sessions.token, token));
    return undefined;
  }
  return toLocalUser(row.user);
}

export async function getUserById(userId: string): Promise<LocalUser | undefined> {
  const rows = await getDb().select().from(schema.users).where(eq(schema.users.id, userId)).limit(1);
  return rows[0] ? toLocalUser(rows[0]) : undefined;
}

export async function describeSeller(sellerId: string): Promise<string> {
  if (sellerId.startsWith('user:')) {
    const user = await getUserById(sellerId.slice(5));
    return user?.name ?? sellerId;
  }
  if (sellerId.startsWith('wallet:')) {
    const address = sellerId.slice(7);
    return `${address.slice(0, 6)}…${address.slice(-4)}`;
  }
  return sellerId;
}

export async function destroySession(token: string | undefined): Promise<void> {
  if (!token) return;
  await getDb().delete(schema.sessions).where(eq(schema.sessions.token, token));
}

export async function attachWallet(userId: string, walletAddress: string): Promise<void> {
  await getDb().update(schema.users).set({ walletAddress }).where(eq(schema.users.id, userId));
}

export async function setUserRole(userId: string, role: 'user' | 'moderator' | 'admin'): Promise<void> {
  await getDb().update(schema.users).set({ role }).where(eq(schema.users.id, userId));
}

async function participantsOf(threadId: string): Promise<string[]> {
  const rows = await getDb()
    .select({ userId: schema.threadParticipants.userId })
    .from(schema.threadParticipants)
    .where(eq(schema.threadParticipants.threadId, threadId));
  return rows.map((row) => row.userId);
}

function toLocalThread(thread: ThreadRow, participantIds: string[]): LocalThread {
  return {
    id: thread.id,
    listingId: thread.listingId ?? '',
    participantIds,
    createdAt: thread.createdAt.toISOString(),
  };
}

export async function openThread(listingId: string, buyerId: string, sellerId: string): Promise<LocalThread> {
  await ensureSellerUser(sellerId);
  const db = getDb();

  const threads = await db
    .select()
    .from(schema.messageThreads)
    .where(eq(schema.messageThreads.listingId, listingId));
  for (const thread of threads) {
    const participants = await participantsOf(thread.id);
    if (participants.includes(buyerId) && participants.includes(sellerId)) {
      return toLocalThread(thread, [sellerId, buyerId]);
    }
  }

  const [created] = await db
    .insert(schema.messageThreads)
    .values({ listingId })
    .returning();
  if (!created) throw new Error('THREAD_NOT_CREATED');
  await db.insert(schema.threadParticipants).values([
    { threadId: created.id, userId: sellerId },
    { threadId: created.id, userId: buyerId },
  ]);
  return toLocalThread(created, [sellerId, buyerId]);
}

export async function listThreadsForUser(userId: string): Promise<LocalThread[]> {
  const db = getDb();
  const participations = await db
    .select({ threadId: schema.threadParticipants.threadId })
    .from(schema.threadParticipants)
    .where(eq(schema.threadParticipants.userId, userId));
  if (participations.length === 0) return [];

  const threads = await db
    .select()
    .from(schema.messageThreads)
    .where(inArray(schema.messageThreads.id, participations.map((row) => row.threadId)))
    .orderBy(desc(schema.messageThreads.createdAt));

  return Promise.all(threads.map(async (thread) => toLocalThread(thread, await participantsOf(thread.id))));
}

export async function getThreadForUser(threadId: string, userId: string): Promise<LocalThread | undefined> {
  const rows = await getDb()
    .select()
    .from(schema.messageThreads)
    .where(eq(schema.messageThreads.id, threadId))
    .limit(1);
  const thread = rows[0];
  if (!thread) return undefined;
  const participants = await participantsOf(thread.id);
  return participants.includes(userId) ? toLocalThread(thread, participants) : undefined;
}

export async function listMessages(threadId: string): Promise<LocalMessage[]> {
  const rows = await getDb()
    .select()
    .from(schema.messages)
    .where(eq(schema.messages.threadId, threadId))
    .orderBy(asc(schema.messages.createdAt));
  const participants = await participantsOf(threadId);

  return rows.map((row) => ({
    id: row.id,
    threadId,
    fromId: row.senderId,
    toId: participants.find((participant) => participant !== row.senderId) ?? '',
    body: row.body,
    createdAt: row.createdAt.toISOString(),
    read: Boolean(row.readAt),
  }));
}

export async function sendMessage(threadId: string, fromId: string, body: string): Promise<LocalMessage | undefined> {
  const thread = await getThreadForUser(threadId, fromId);
  if (!thread) return undefined;
  const trimmed = body.trim();
  if (trimmed.length === 0 || trimmed.length > 2000) return undefined;

  const toId = thread.participantIds.find((participant) => participant !== fromId) ?? '';
  const [row] = await getDb()
    .insert(schema.messages)
    .values({ threadId, senderId: fromId, body: trimmed })
    .returning();
  if (!row) throw new Error('MESSAGE_NOT_CREATED');
  return {
    id: row.id,
    threadId,
    fromId,
    toId,
    body: row.body,
    createdAt: row.createdAt.toISOString(),
    read: false,
  };
}

export async function markThreadRead(threadId: string, readerId: string): Promise<void> {
  await getDb()
    .update(schema.messages)
    .set({ readAt: new Date() })
    .where(and(eq(schema.messages.threadId, threadId), ne(schema.messages.senderId, readerId), isNull(schema.messages.readAt)));
}

export async function createOrder(input: {
  listingId: string;
  buyerAddress: string;
  sellerAddress: string;
  amountMinor: number;
  currency: string;
  txHash: string;
  status: 'escrow' | 'completed' | 'pending' | 'confirmed';
}): Promise<LocalOrder> {
  const [row] = await getDb()
    .insert(schema.paymentOrders)
    .values({
      listingId: input.listingId,
      buyerAddress: input.buyerAddress,
      sellerAddress: input.sellerAddress,
      amountMinor: Math.round(input.amountMinor),
      currency: input.currency,
      txHash: input.txHash.toLowerCase(),
      status: input.status,
    })
    .returning();
  if (!row) throw new Error('ORDER_NOT_CREATED');
  return {
    id: row.id,
    listingId: row.listingId ?? '',
    buyerAddress: row.buyerAddress,
    sellerAddress: row.sellerAddress,
    amountMinor: Number(row.amountMinor),
    currency: row.currency,
    txHash: row.txHash,
    status: row.status === 'escrow' || row.status === 'completed' || row.status === 'pending' ? row.status : 'confirmed',
    createdAt: row.createdAt.toISOString(),
  };
}

export async function listOrders(): Promise<LocalOrder[]> {
  const rows = await getDb()
    .select()
    .from(schema.paymentOrders)
    .orderBy(desc(schema.paymentOrders.createdAt));
  return rows.map((row) => ({
    id: row.id,
    listingId: row.listingId ?? '',
    buyerAddress: row.buyerAddress,
    sellerAddress: row.sellerAddress,
    amountMinor: Number(row.amountMinor),
    currency: row.currency,
    txHash: row.txHash,
    status: row.status === 'escrow' || row.status === 'completed' || row.status === 'pending' ? row.status : 'confirmed',
    createdAt: row.createdAt.toISOString(),
  }));
}

function toLocalRating(row: typeof schema.sellerRatings.$inferSelect): LocalRating {
  return {
    id: row.id,
    sellerId: row.sellerId,
    reviewerId: row.reviewerId,
    listingId: row.listingId ?? undefined,
    score: row.score,
    comment: row.comment ?? undefined,
    createdAt: row.createdAt.toISOString(),
  };
}

export async function rateSeller(input: {
  sellerId: string;
  reviewerId: string;
  listingId?: string;
  score: number;
  comment?: string;
}): Promise<LocalRating | undefined> {
  const sellerIdentity = input.sellerId.startsWith('user:') ? input.sellerId.slice(5) : input.sellerId;
  if (sellerIdentity === input.reviewerId) return undefined;
  await ensureSellerUser(input.sellerId);
  const score = Math.round(input.score);
  if (!Number.isFinite(score) || score < 1 || score > 5) return undefined;
  const comment = input.comment?.trim().slice(0, 1000) || undefined;

  const [row] = await getDb()
    .insert(schema.sellerRatings)
    .values({
      sellerId: input.sellerId,
      reviewerId: input.reviewerId,
      listingId: input.listingId ?? null,
      score,
      comment,
    })
    .onConflictDoUpdate({
      target: [schema.sellerRatings.sellerId, schema.sellerRatings.reviewerId],
      set: { score, comment, listingId: input.listingId ?? null },
    })
    .returning();
  return row ? toLocalRating(row) : undefined;
}

export async function listRatingsForSeller(sellerId: string): Promise<LocalRating[]> {
  const rows = await getDb()
    .select()
    .from(schema.sellerRatings)
    .where(eq(schema.sellerRatings.sellerId, sellerId))
    .orderBy(desc(schema.sellerRatings.createdAt));
  return rows.map(toLocalRating);
}

export async function getSellerStats(sellerId: string): Promise<SellerStats> {
  const ratings = await listRatingsForSeller(sellerId);
  if (ratings.length === 0) return { count: 0, average: 0 };
  const total = ratings.reduce((sum, rating) => sum + rating.score, 0);
  return { count: ratings.length, average: Math.round((total / ratings.length) * 100) / 100 };
}

function mapOfferRow(row: typeof schema.offers.$inferSelect): LocalOffer {
  return {
    id: row.id,
    listingId: row.listingId ?? '',
    buyerId: row.buyerId,
    amountMinor: Number(row.amountMinor),
    currency: row.currency,
    message: row.message ?? undefined,
    status: row.status === 'accepted' || row.status === 'declined' || row.status === 'cancelled' ? row.status : 'pending',
    createdAt: row.createdAt.toISOString(),
  };
}

export async function createOffer(input: {
  listingId: string;
  buyerId: string;
  amountMinor: number;
  currency: string;
  message?: string;
}): Promise<LocalOffer> {
  const [row] = await getDb()
    .insert(schema.offers)
    .values({
      listingId: input.listingId,
      buyerId: input.buyerId,
      amountMinor: Math.round(input.amountMinor),
      currency: input.currency,
      message: input.message,
    })
    .returning();
  if (!row) throw new Error('OFFER_NOT_CREATED');
  return mapOfferRow(row);
}

export async function listOffersForListing(listingId: string): Promise<LocalOffer[]> {
  const rows = await getDb().select().from(schema.offers).where(eq(schema.offers.listingId, listingId)).orderBy(desc(schema.offers.createdAt));
  return rows.map(mapOfferRow);
}

export async function listOffersByBuyer(buyerId: string): Promise<LocalOffer[]> {
  const rows = await getDb().select().from(schema.offers).where(eq(schema.offers.buyerId, buyerId)).orderBy(desc(schema.offers.createdAt));
  return rows.map(mapOfferRow);
}

export async function respondToOffer(offerId: string, status: 'accepted' | 'declined'): Promise<LocalOffer | undefined> {
  const [row] = await getDb()
    .update(schema.offers)
    .set({ status })
    .where(and(eq(schema.offers.id, offerId), eq(schema.offers.status, 'pending')))
    .returning();
  return row ? mapOfferRow(row) : undefined;
}

export async function cancelOffer(offerId: string, buyerId: string): Promise<LocalOffer | undefined> {
  const [row] = await getDb()
    .update(schema.offers)
    .set({ status: 'cancelled' })
    .where(and(eq(schema.offers.id, offerId), eq(schema.offers.buyerId, buyerId), eq(schema.offers.status, 'pending')))
    .returning();
  return row ? mapOfferRow(row) : undefined;
}

export async function listOffersForSeller(sellerKey: string): Promise<LocalOffer[]> {
  const rows = await getDb()
    .select({ offer: schema.offers })
    .from(schema.offers)
    .innerJoin(schema.listings, eq(schema.offers.listingId, schema.listings.id))
    .where(eq(schema.listings.sellerId, sellerKey))
    .orderBy(desc(schema.offers.createdAt));
  return rows.map((row) => mapOfferRow(row.offer));
}

function mapForumThread(row: typeof schema.communityThreads.$inferSelect): LocalForumThread {
  return {
    id: row.id,
    authorId: row.authorId,
    category: row.category === 'feedback' || row.category === 'support' ? row.category : 'events',
    title: row.title,
    body: row.body,
    createdAt: row.createdAt.toISOString(),
  };
}

function mapForumReply(row: typeof schema.communityReplies.$inferSelect): LocalForumReply {
  return { id: row.id, threadId: row.threadId ?? '', authorId: row.authorId, body: row.body, createdAt: row.createdAt.toISOString() };
}

export async function createForumThread(input: {
  authorId: string;
  category: 'events' | 'feedback' | 'support';
  title: string;
  body: string;
}): Promise<LocalForumThread> {
  const [row] = await getDb()
    .insert(schema.communityThreads)
    .values({ authorId: input.authorId, category: input.category, title: input.title.trim().slice(0, 200), body: input.body.trim().slice(0, 4000) })
    .returning();
  if (!row) throw new Error('THREAD_NOT_CREATED');
  return mapForumThread(row);
}

export async function listForumThreads(category?: string): Promise<LocalForumThread[]> {
  const baseQuery = getDb().select().from(schema.communityThreads);
  const rows = category
    ? await baseQuery.where(eq(schema.communityThreads.category, category)).orderBy(desc(schema.communityThreads.createdAt))
    : await baseQuery.orderBy(desc(schema.communityThreads.createdAt));
  return rows.map(mapForumThread);
}

export async function getForumThread(threadId: string): Promise<LocalForumThread | undefined> {
  const [row] = await getDb().select().from(schema.communityThreads).where(eq(schema.communityThreads.id, threadId));
  return row ? mapForumThread(row) : undefined;
}

export async function listForumReplies(threadId: string): Promise<LocalForumReply[]> {
  const rows = await getDb()
    .select()
    .from(schema.communityReplies)
    .where(eq(schema.communityReplies.threadId, threadId))
    .orderBy(schema.communityReplies.createdAt);
  return rows.map(mapForumReply);
}

export async function createForumReply(input: { threadId: string; authorId: string; body: string }): Promise<LocalForumReply | undefined> {
  const [row] = await getDb()
    .insert(schema.communityReplies)
    .values({ threadId: input.threadId, authorId: input.authorId, body: input.body.trim().slice(0, 4000) })
    .returning();
  return row ? mapForumReply(row) : undefined;
}

export async function setUserBanned(userId: string, banned: boolean): Promise<void> {
  await getDb().update(schema.users).set({ banned }).where(eq(schema.users.id, userId));
  if (banned) {
    await getDb().delete(schema.sessions).where(eq(schema.sessions.userId, userId));
  }
}

export async function listUsers(limit = 50): Promise<LocalUser[]> {
  const rows = await getDb().select().from(schema.users).orderBy(desc(schema.users.createdAt)).limit(limit);
  return rows.map((row) => ({
    id: row.id,
    email: row.email,
    name: row.name ?? '',
    salt: '',
    passwordHash: '',
    role: row.role === 'admin' || row.role === 'moderator' ? row.role : 'user',
    banned: row.banned === true,
    createdAt: row.createdAt.toISOString(),
  }));
}

export async function listAllThreads(limit = 50): Promise<LocalThread[]> {
  const rows = await getDb()
    .select()
    .from(schema.messageThreads)
    .orderBy(desc(schema.messageThreads.createdAt))
    .limit(limit);
  return Promise.all(rows.map(async (row) => toLocalThread(row, await participantsOf(row.id))));
}

export async function listAllOffers(limit = 50): Promise<LocalOffer[]> {
  const rows = await getDb().select().from(schema.offers).orderBy(desc(schema.offers.createdAt)).limit(limit);
  return rows.map(mapOfferRow);
}

export async function updateUserWhatsapp(userId: string, whatsapp: string): Promise<void> {
  await getDb().update(schema.users).set({ whatsapp: whatsapp.replace(/[^0-9+]/g, '').slice(0, 24) || null }).where(eq(schema.users.id, userId));
}

function mapNewsArticle(row: typeof schema.newsArticles.$inferSelect): LocalNewsArticle {
  return {
    id: row.id,
    outlet: row.outlet,
    title: row.title,
    url: row.url,
    country: row.country ?? undefined,
    summary: row.summary ?? '',
    imageUrl: row.imageUrl ?? undefined,
    sourceUrl: row.sourceUrl ?? undefined,
    publishedAt: row.publishedAt.toISOString(),
    fetchedAt: row.fetchedAt.toISOString(),
  };
}

export async function createChatMessage(userId: string, body: string): Promise<LocalChatMessage | undefined> {
  const clean = body.trim().slice(0, 300);
  if (!clean) return undefined;
  const [row] = await getDb().insert(schema.chatMessages).values({ userId, body: clean }).returning();
  return row ? { id: row.id, userId: row.userId, body: row.body, createdAt: row.createdAt.toISOString() } : undefined;
}

export async function listChatMessages(limit = 100): Promise<LocalChatMessage[]> {
  const rows = await getDb().select().from(schema.chatMessages).orderBy(desc(schema.chatMessages.createdAt)).limit(limit);
  return rows.map((row) => ({ id: row.id, userId: row.userId, body: row.body, createdAt: row.createdAt.toISOString() })).reverse();
}

export async function upsertNewsArticles(rows: Array<{ outlet: string; title: string; url: string; country?: string; summary: string; imageUrl?: string; sourceUrl?: string; publishedAt: string }>): Promise<number> {
  if (rows.length === 0) return 0;
  const result = await getDb()
    .insert(schema.newsArticles)
    .values(rows.map((row) => ({ outlet: row.outlet, title: row.title, url: row.url, country: row.country ?? null, summary: row.summary || null, imageUrl: row.imageUrl ?? null, sourceUrl: row.sourceUrl ?? null, publishedAt: new Date(row.publishedAt) })))
    .onConflictDoUpdate({ target: schema.newsArticles.url, set: { title: sql`excluded.title`, country: sql`excluded.country`, summary: sql`excluded.summary`, imageUrl: sql`excluded.image_url`, sourceUrl: sql`excluded.source_url`, publishedAt: sql`excluded.published_at` } })
    .returning({ id: schema.newsArticles.id });
  return result.length;
}

export async function listNewsArticles(limit = 60): Promise<LocalNewsArticle[]> {
  const rows = await getDb().select().from(schema.newsArticles).orderBy(desc(schema.newsArticles.publishedAt)).limit(limit);
  return rows.map(mapNewsArticle);
}

export async function getNewsMeta(key: string): Promise<string | undefined> {
  const [row] = await getDb().select().from(schema.newsMeta).where(eq(schema.newsMeta.key, key));
  return row?.value;
}

export async function setNewsMeta(key: string, value: string): Promise<void> {
  await getDb().insert(schema.newsMeta).values({ key, value }).onConflictDoUpdate({ target: schema.newsMeta.key, set: { value } });
}

export async function listOrdersByBuyer(buyerAddress: string): Promise<LocalOrder[]> {
  const rows = await getDb()
    .select()
    .from(schema.paymentOrders)
    .where(eq(schema.paymentOrders.buyerAddress, buyerAddress))
    .orderBy(desc(schema.paymentOrders.createdAt));
  return rows.map((row) => ({
    id: row.id,
    listingId: row.listingId ?? '',
    buyerAddress: row.buyerAddress,
    sellerAddress: row.sellerAddress,
    amountMinor: Number(row.amountMinor),
    currency: row.currency,
    txHash: row.txHash,
    status: row.status === 'escrow' || row.status === 'completed' || row.status === 'pending' ? row.status : 'confirmed',
    createdAt: row.createdAt.toISOString(),
  }));
}

export async function confirmOrder(orderId: string, buyerAddress: string): Promise<LocalOrder | undefined> {
  const [row] = await getDb()
    .update(schema.paymentOrders)
    .set({ status: 'completed' })
    .where(and(eq(schema.paymentOrders.id, orderId), eq(schema.paymentOrders.buyerAddress, buyerAddress), eq(schema.paymentOrders.status, 'escrow')))
    .returning();
  if (!row) return undefined;
  return {
    id: row.id,
    listingId: row.listingId ?? '',
    buyerAddress: row.buyerAddress,
    sellerAddress: row.sellerAddress,
    amountMinor: Number(row.amountMinor),
    currency: row.currency,
    txHash: row.txHash,
    status: 'completed',
    createdAt: row.createdAt.toISOString(),
  };
}

export async function listReports(limit = 30) {
  const rows = await getDb().select().from(schema.reports).orderBy(desc(schema.reports.createdAt)).limit(limit);
  return rows.map((row) => ({
    id: row.id,
    listingId: row.listingId ?? '',
    reporterId: row.reporterId ?? '',
    reason: row.reason,
    details: row.details ?? undefined,
    createdAt: row.createdAt.toISOString(),
  }));
}

export async function listAuditLogs(limit = 30) {
  const rows = await getDb().select().from(schema.auditLog).orderBy(desc(schema.auditLog.createdAt)).limit(limit);
  return rows.map((row) => ({
    id: row.id ?? '',
    actorId: row.actorId ?? '',
    action: row.action,
    targetType: row.targetType,
    targetId: row.targetId,
    createdAt: row.createdAt.toISOString(),
  }));
}
