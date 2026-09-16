import { withAdmin, ok, bad } from '@/lib/api-helpers';
import { vipTiers, updateVipTiers } from '@/lib/db';

export const GET = withAdmin(async () => {
  return ok({ tiers: await vipTiers() });
});

export const POST = withAdmin(async (req, { user }) => {
  const { tiers } = await req.json().catch(() => ({}));
  if (!Array.isArray(tiers) || tiers.length === 0) return bad('Provide the tier rows.');
  return ok(await updateVipTiers(tiers, user));
});
