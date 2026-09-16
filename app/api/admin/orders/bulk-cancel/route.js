import { withAdmin, ok, bad } from '@/lib/api-helpers';
import { cancelOrder } from '@/lib/db';

export const POST = withAdmin(async (req, { user }) => {
  const { ids } = await req.json().catch(() => ({}));
  if (!Array.isArray(ids) || ids.length === 0) return bad('Provide an array of order ids.');
  const results = [];
  for (const id of ids) {
    const res = await cancelOrder(id, user, { force: true });
    results.push({ id, ok: !res.error, error: res.error || null });
  }
  return ok({ results });
}, { perm: 'orders' });
