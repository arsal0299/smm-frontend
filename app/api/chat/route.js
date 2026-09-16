import { withUser, ok, bad } from '@/lib/api-helpers';
import { chatDataForUser, sendUserChat } from '@/lib/db';

export const GET = withUser(async (req, { user }) => {
  const { searchParams } = new URL(req.url);
  const markRead = searchParams.get('markRead') === '1';
  return ok(await chatDataForUser(user, { markRead }));
});

export const POST = withUser(async (req, { user }) => {
  const { message } = await req.json().catch(() => ({}));
  const res = await sendUserChat(user, message);
  if (res.error) return bad(res.error);
  return ok(res);
});
