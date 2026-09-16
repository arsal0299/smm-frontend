import { withUser, ok } from '@/lib/api-helpers';
import { getOrder } from '@/lib/db';

export const GET = withUser(async (req, { user, params }) => {
  const order = await getOrder(params.id, user);
  if (!order) return ok({ error: 'Order not found.' });
  return ok({ order });
});
