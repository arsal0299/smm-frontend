import { NextResponse } from 'next/server';
import { registerAndSetSession } from '@/lib/auth';

export async function POST(req) {
  const { email, password, full_name: fullName, ref } = await req.json().catch(() => ({}));
  if (!email || !password || !fullName) return NextResponse.json({ error: 'All fields are required.' }, { status: 400 });
  if (!/^\S+@\S+\.\S+$/.test(email)) return NextResponse.json({ error: 'Please enter a valid email address.' }, { status: 400 });
  if (String(password).length < 6) return NextResponse.json({ error: 'Password must be at least 6 characters.' }, { status: 400 });

  const res = NextResponse.json({ ok: true });
  const cookiesAdapter = {
    get: (k) => req.cookies.get(k)?.value,
    set: (k, v, o) => res.cookies.set(k, v, o),
  };
  const result = await registerAndSetSession(cookiesAdapter, { email, password, full_name: fullName, refCode: ref });
  if (result.error) return NextResponse.json({ error: result.error }, { status: 400 });
  if (result.needsEmailConfirm) return NextResponse.json({ needsEmailConfirm: true });
  return res;
}
