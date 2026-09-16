import { withUser, ok } from '@/lib/api-helpers';
import { listUserOrders } from '@/lib/db';

export const GET = withUser(async (req, { user }) => {
  const { searchParams } = new URL(req.url);
  const rows = await listUserOrders(user, {
    search: searchParams.get('search') || '',
    status: searchParams.get('status') || '',
  });
  return ok({ orders: rows });
});
