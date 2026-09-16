import { withAdmin, ok, bad } from '@/lib/api-helpers';
import { adminListUsers, adminUpdateUser, adminCreateSubAdmin, writeAudit } from '@/lib/db';
import { getStore, audit as demoAudit } from '@/lib/store';
import { uid, nowISO } from '@/lib/format';

export const GET = withAdmin(async (req) => {
  const { searchParams } = new URL(req.url);
  return ok({ users: await adminListUsers(searchParams.get('search') || '') });
});

export const POST = withAdmin(async (req, { user }) => {
  const body = await req.json().catch(() => ({}));
  if (body.action === 'ban' || body.action === 'unban' || body.action === 'adjust') {
    const res = await adminUpdateUser(body, user);
    if (res.error) return bad(res.error);
    return ok(res);
  }
  if (body.action === 'create-subadmin') {
    if (user.role !== 'superadmin') return bad('Only a superadmin can create sub-admins.', 403);
    if (!body.email || !body.full_name || !body.password) return bad('Email, name and password are required.');
    const res = await adminCreateSubAdmin({ email: String(body.email).toLowerCase(), full_name: body.full_name, password: body.password, role: body.role || 'support' }, user);
    if (res.error) return bad(res.error);
    return ok(res);
  }
  return bad('Unknown action.');
});
