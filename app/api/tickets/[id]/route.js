import { withUser, ok, bad } from '@/lib/api-helpers';
import { ticketDetail, replyTicket } from '@/lib/db';

export const GET = withUser(async (req, { user, params }) => {
  const t = await ticketDetail(user, params.id);
  if (!t) return bad('Ticket not found.', 404);
  return ok({ ticket: t });
});

export const POST = withUser(async (req, { user, params }) => {
  const { message } = await req.json().catch(() => ({}));
  const res = await replyTicket(user, params.id, message);
  if (res.error) return bad(res.error);
  const t = await ticketDetail(user, params.id);
  return ok({ ticket: t });
});
