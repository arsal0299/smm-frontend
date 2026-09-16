import { withUser, ok, bad } from '@/lib/api-helpers';
import { cancelOrder } from '@/lib/db';

export const POST = withUser(async (req, { user, params }) => {
  const res = await cancelOrder(params.id, user);
  if (res.error) return bad(res.error);
  return ok(res);
});
