import { NextResponse } from 'next/server';
import { loginAndSetSession } from '@/lib/auth';

export async function POST(req) {
  const { email, password } = await req.json().catch(() => ({}));
  if (!email || !password) return NextResponse.json({ error: 'Email and password are required.' }, { status: 400 });
  const res = NextResponse.json({ ok: true });
  const cookiesAdapter = {
    get: (k) => req.cookies.get(k)?.value,
    set: (k, v, o) => res.cookies.set(k, v, o),
  };
  const result = await loginAndSetSession(cookiesAdapter, email, password);
  if (result.error) return NextResponse.json({ error: result.error }, { status: 401 });
  return res;
}
