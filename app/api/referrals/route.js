import { withUser, ok } from '@/lib/api-helpers';
import { referralData } from '@/lib/db';

export const GET = withUser(async (req, { user }) => {
  return ok(await referralData(user));
});
