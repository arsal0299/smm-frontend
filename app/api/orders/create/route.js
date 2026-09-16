import { withUser, ok, bad } from '@/lib/api-helpers';
import { createOrder } from '@/lib/db';

export const POST = withUser(async (req, { user }) => {
  const { serviceType, countryId, tierNumber } = await req.json().catch(() => ({}));
  if (!serviceType || countryId == null || tierNumber == null) {
    return bad('Service, country and the exact tier are all required.');
  }
  const res = await createOrder(user, { serviceType, countryId, tierNumber });
  if (res.error) return bad(res.error);
  return ok(res);
});
