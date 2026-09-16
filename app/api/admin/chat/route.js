import { withAdmin, ok, bad } from '@/lib/api-helpers';
import { adminChatThreads, adminChatMessages, adminSendChat } from '@/lib/db';

export const GET = withAdmin(async (req) => {
  const { searchParams } = new URL(req.url);
  const threadId = searchParams.get('threadId');
  if (threadId) return ok({ messages: await adminChatMessages(threadId, { markRead: true }) });
  return ok({ threads: await adminChatThreads() });
}, { perm: 'chat' });

export const POST = withAdmin(async (req, { user }) => {
  const { threadId, message } = await req.json().catch(() => ({}));
  if (!threadId) return bad('threadId is required.');
  const res = await adminSendChat(user, threadId, message);
  if (res.error) return bad(res.error);
  return ok(res);
}, { perm: 'chat' });
