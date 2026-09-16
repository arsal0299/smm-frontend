import { withUser, ok } from '@/lib/api-helpers';
import { getCatalogForUser, activeAnnouncement } from '@/lib/db';

export const GET = withUser(async (req, { user }) => {
  const [catalog, announcement] = await Promise.all([getCatalogForUser(user), activeAnnouncement()]);
  return ok({ ...catalog, announcement: announcement?.message || null });
});
