import { withUser, ok, bad } from '@/lib/api-helpers';
import { updateProfile } from '@/lib/db';

export const POST = withUser(async (req, { user }) => {
  const body = await req.json().catch(() => ({}));
  const res = await updateProfile(user, body);
  if (res.error) return bad(res.error);
  return ok(res);
});
