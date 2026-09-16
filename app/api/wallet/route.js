import { withUser, ok } from '@/lib/api-helpers';
import { walletData } from '@/lib/db';

export const GET = withUser(async (req, { user }) => {
  return ok(await walletData(user));
});
