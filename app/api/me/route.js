import { withUser, ok } from '@/lib/api-helpers';
import { getSettings, publicSettings, activeAnnouncement, vipTiers, sanitizeUser, referralData } from '@/lib/db';

export const GET = withUser(async (req, { user }) => {
  const [settings, announcement, vips] = await Promise.all([getSettings(), activeAnnouncement(), vipTiers()]);
  const vip = vips.find((v) => v.id === user.vip_tier_id) || vips[0] || null;
  return ok({
    user: sanitizeUser(user),
    vip,
    settings: publicSettings(settings),
    announcement: announcement?.message || null,
  });
});
