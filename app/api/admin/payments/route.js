import { withAdmin, ok, bad } from '@/lib/api-helpers';
import { adminListTopups, adminDecideTopup } from '@/lib/db';

export const GET = withAdmin(async () => {
  return ok({ topups: await adminListTopups() });
});

export const POST = withAdmin(async (req, { user }) => {
  const { id, approve } = await req.json().catch(() => ({}));
  if (!id) return bad('id is required.');
  const res = await adminDecideTopup(id, !!approve, user);
  if (res.error) return bad(res.error);
  return ok(res);
});
