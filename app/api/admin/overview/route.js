import { withAdmin, ok } from '@/lib/api-helpers';
import { adminOverview, latestHealth, activeAnnouncement, getSettings } from '@/lib/db';

export const GET = withAdmin(async () => {
  const [stats, health, announcement, settings] = await Promise.all([
    adminOverview(), latestHealth(), activeAnnouncement(), getSettings(),
  ]);
  return ok({ stats, health, announcement, maintenance: !!settings?.maintenance_mode });
});
