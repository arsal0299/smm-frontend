import { withAdmin, ok, bad } from '@/lib/api-helpers';
import { adminRefund } from '@/lib/db';

export const POST = withAdmin(async (req, { user }) => {
  const { orderId } = await req.json().catch(() => ({}));
  if (!orderId) return bad('orderId is required.');
  const res = await adminRefund(orderId, user);
  if (res.error) return bad(res.error);
  return ok(res);
}, { perm: 'orders' });
