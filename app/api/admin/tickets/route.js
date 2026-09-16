import { withAdmin, ok, bad } from '@/lib/api-helpers';
import { adminListTickets, adminSetTicketStatus, replyTicket } from '@/lib/db';

export const GET = withAdmin(async () => {
  return ok({ tickets: await adminListTickets() });
}, { perm: 'tickets' });

export const POST = withAdmin(async (req, { user }) => {
  const { id, action, message, status } = await req.json().catch(() => ({}));
  if (!id) return bad('id is required.');
  if (action === 'reply') {
    const res = await replyTicket(user, id, message);
    if (res.error) return bad(res.error);
    return ok(res);
  }
  if (action === 'status') {
    const res = await adminSetTicketStatus(id, status || 'closed', user);
    if (res.error) return bad(res.error);
    return ok(res);
  }
  return bad('Unknown action.');
}, { perm: 'tickets' });
