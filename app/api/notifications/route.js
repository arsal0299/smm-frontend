import { withUser, ok } from '@/lib/api-helpers';
import { listNotifications, markNotificationsRead } from '@/lib/db';

export const GET = withUser(async (req, { user }) => {
  const rows = await listNotifications(user);
  return ok({ notifications: rows, unread: rows.filter((n) => !n.read).length });
});

export const POST = withUser(async (req, { user }) => {
  await markNotificationsRead(user);
  return ok({ ok: true });
});
