import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { getSessionUser } from './auth';

export async function currentUser() {
  try {
    return await getSessionUser(cookies());
  } catch {
    return null;
  }
}

export const ok = (data) => NextResponse.json(data);
export const bad = (msg, code = 400) => NextResponse.json({ error: msg }, { status: code });

// wrap a handler so it only runs for signed-in users
export function withUser(handler) {
  return async (req, ctx) => {
    const user = await currentUser();
    if (!user) return bad('Please sign in to continue.', 401);
    return handler(req, { ...ctx, user });
  };
}

// wrap a handler for admins. Sub-admins (role 'support') only get
// chat + tickets endpoints.
export function withAdmin(handler, { perm } = {}) {
  return async (req, ctx) => {
    const user = await currentUser();
    if (!user) return bad('Please sign in to continue.', 401);
    if (user.role === 'user') return bad('Admin access required.', 403);
    if (user.role === 'support' && perm && !['chat', 'tickets'].includes(perm)) {
      return bad('Your role does not include this area.', 403);
    }
    return handler(req, { ...ctx, user });
  };
}
