import { withAdmin, ok } from '@/lib/api-helpers';
import { adminListOrders } from '@/lib/db';

export const GET = withAdmin(async (req) => {
  const { searchParams } = new URL(req.url);
  return ok({ orders: await adminListOrders({ search: searchParams.get('search') || '', status: searchParams.get('status') || '' }) });
}, { perm: 'orders' });
