import { withUser, ok, bad } from '@/lib/api-helpers';
import { listUserTickets, createTicket } from '@/lib/db';

export const GET = withUser(async (req, { user }) => {
  return ok({ tickets: await listUserTickets(user) });
});

export const POST = withUser(async (req, { user }) => {
  const { subject, message } = await req.json().catch(() => ({}));
  const res = await createTicket(user, { subject, message });
  if (res.error) return bad(res.error);
  return ok(res);
});
