import { withAdmin, ok, bad } from '@/lib/api-helpers';
import { activeAnnouncement, setAnnouncement } from '@/lib/db';

export const GET = withAdmin(async () => {
  return ok({ announcement: await activeAnnouncement() });
});

export const POST = withAdmin(async (req, { user }) => {
  const { message, active } = await req.json().catch(() => ({}));
  if (active && (!message || !String(message).trim())) return bad('Announcement text is required.');
  const res = await setAnnouncement({ message: String(message || '').slice(0, 300), active: !!active }, user.id);
  if (res.error) return bad(res.error);
  return ok(res);
});
