import { withAdmin, ok, bad } from '@/lib/api-helpers';
import { getAdminCatalog, setMarginLevel, toggleCatalogItem, syncCatalog } from '@/lib/db';

export const GET = withAdmin(async () => {
  return ok({ catalog: await getAdminCatalog() });
});

export const POST = withAdmin(async (req, { user }) => {
  const body = await req.json().catch(() => ({}));
  if (body.action === 'margin') {
    const res = await setMarginLevel({ level: body.level, id: body.id, value: body.value }, user.id);
    if (res.error) return bad(res.error);
    return ok(res);
  }
  if (body.action === 'toggle') {
    const res = await toggleCatalogItem({ kind: body.kind, id: body.id, enabled: body.enabled }, user.id);
    if (res.error) return bad(res.error);
    return ok(res);
  }
  if (body.action === 'sync') {
    const res = await syncCatalog(user.id);
    if (res.error) return bad(res.error);
    return ok(res);
  }
  return bad('Unknown action.');
});
