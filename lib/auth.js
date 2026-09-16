import crypto from 'crypto';

// Session handling for both modes:
//  - demo mode: signed cookie carries the in-store user id
//  - supabase mode: signed cookie carries Supabase access + refresh tokens
import { SUPABASE_CONFIGURED, supabaseAdmin } from './supabase-server';
import { getStore } from './store';

const SECRET = process.env.SESSION_SECRET || 'vaultline-dev-secret-do-not-use-in-prod';
const COOKIE = 'vault_session';
const MAX_AGE = 60 * 60 * 24 * 14; // 14 days

const sign = (v) => crypto.createHmac('sha256', SECRET).update(v).digest('base64url');
const pack = (obj) => Buffer.from(JSON.stringify(obj)).toString('base64url');

export function sessionCookieValue(payload) {
  const body = pack(payload);
  return `${body}.${sign(body)}`;
}

export function parseSessionCookie(value) {
  if (!value || !value.includes('.')) return null;
  const [body, sig] = value.split('.');
  try {
    if (sign(body) !== sig) return null;
    return JSON.parse(Buffer.from(body, 'base64url').toString());
  } catch {
    return null;
  }
}

export function setSessionCookies(cookies, payload) {
  const value = sessionCookieValue(payload);
  cookies.set(COOKIE, value, { httpOnly: true, sameSite: 'lax', path: '/', maxAge: MAX_AGE, secure: process.env.NODE_ENV === 'production' });
}

export function clearSessionCookies(cookies) {
  cookies.set(COOKIE, '', { httpOnly: true, sameSite: 'lax', path: '/', maxAge: 0 });
}

export function readSession(cookies) {
  return parseSessionCookie(cookies.get(COOKIE)?.value);
}

// --- Supabase auth helpers ---------------------------------------------------
async function sbLogin(email, password) {
  const { createClient } = await import('@supabase/supabase-js');
  const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data, error } = await sb.auth.signInWithPassword({ email, password });
  if (error) return { error: 'Invalid email or password.' };
  return { session: data.session };
}

async function sbUserFromSession(session) {
  const admin = supabaseAdmin();
  const { data, error } = await admin.auth.getUser(session.access_token);
  if (error || !data?.user) return null;
  return data.user;
}

// --- unified session ----------------------------------------------------------
// Returns { user, settings-less } or null. `user` is normalized:
// { id, email, full_name, wallet_balance, role, status, referral_code, ... }
export async function getSessionUser(cookies) {
  const session = readSession(cookies);
  if (!session) return null;

  if (!SUPABASE_CONFIGURED) {
    const store = getStore();
    const u = store.users.find((x) => x.id === session.uid);
    if (!u || u.status === 'banned') return null;
    u.last_seen = new Date().toISOString();
    return u;
  }

  let tokens = session;
  let authUser = await sbUserFromSession(tokens);
  if (!authUser && tokens.refresh_token) {
    // try refresh
    const { createClient } = await import('@supabase/supabase-js');
    const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { data } = await sb.auth.refreshSession({ refresh_token: tokens.refresh_token });
    if (data?.session) {
      authUser = await sbUserFromSession(data.session);
      if (authUser) tokens = { access_token: data.session.access_token, refresh_token: data.session.refresh_token };
    }
  }
  if (!authUser) return null;

  // lazily ensure app_users row exists for legacy auth users (412 old accounts)
  const admin = supabaseAdmin();
  let { data: profile } = await admin.from('app_users').select('*').eq('id', authUser.id).maybeSingle();
  if (!profile) {
    const { data: created } = await admin
      .from('app_users')
      .insert({ id: authUser.id, email: authUser.email, full_name: authUser.user_metadata?.full_name || authUser.email.split('@')[0], wallet_balance: 0, role: 'user', status: 'active' })
      .select()
      .single();
    profile = created;
  }
  if (profile.status === 'banned') return null;
  return { ...profile, _tokens: tokens };
}

export async function loginAndSetSession(cookies, email, password) {
  if (!SUPABASE_CONFIGURED) {
    const store = getStore();
    const u = store.users.find((x) => x.email.toLowerCase() === String(email).toLowerCase() && x.password === password);
    if (!u) return { error: 'Invalid email or password.' };
    if (u.status === 'banned') return { error: 'This account has been suspended.' };
    setSessionCookies(cookies, { uid: u.id });
    return { user: u };
  }
  const { session, error } = await sbLogin(email, password);
  if (error || !session) return { error: error || 'Invalid email or password.' };
  setSessionCookies(cookies, { access_token: session.access_token, refresh_token: session.refresh_token });
  return { ok: true };
}

export async function registerAndSetSession(cookies, { email, password, full_name, refCode }) {
  if (!SUPABASE_CONFIGURED) {
    const store = getStore();
    if (store.users.some((x) => x.email.toLowerCase() === email.toLowerCase())) return { error: 'This email is already registered.' };
    const referrer = refCode ? store.users.find((u) => u.referral_code === refCode.toUpperCase()) : null;
    const u = {
      id: crypto.randomUUID(), email, password, full_name, wallet_balance: 0, role: 'user', status: 'active',
      referral_code: 'VLT-' + crypto.randomBytes(3).toString('hex').toUpperCase(),
      referred_by: referrer?.id || null, total_spend: 0, vip_tier_id: 1, two_fa_enabled: false,
      last_seen: new Date().toISOString(), created_at: new Date().toISOString(),
    };
    store.users.push(u);
    if (referrer) store.referrals.push({ id: crypto.randomUUID(), referrer_id: referrer.id, referred_id: u.id, bonus_amount: 100, status: 'pending', created_at: new Date().toISOString() });
    setSessionCookies(cookies, { uid: u.id });
    return { user: u };
  }

  const { createClient } = await import('@supabase/supabase-js');
  const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data, error } = await sb.auth.signUp({ email, password, options: { data: { full_name } } });
  if (error) return { error: error.message.includes('already') ? 'This email is already registered.' : 'Could not create the account. Please check your details.' };
  if (!data.session) return { needsEmailConfirm: true };

  const admin = supabaseAdmin();
  const referrer = refCode ? (await admin.from('app_users').select('*').eq('referral_code', refCode.toUpperCase()).maybeSingle()).data : null;
  await admin.from('app_users').upsert({
    id: data.user.id, email, full_name, wallet_balance: 0, role: 'user', status: 'active',
    referral_code: 'VLT-' + crypto.randomBytes(3).toString('hex').toUpperCase(),
    referred_by: referrer?.id || null,
  });
  if (referrer) await admin.from('referrals').insert({ referrer_id: referrer.id, referred_id: data.user.id, bonus_amount: 100, status: 'pending' });

  setSessionCookies(cookies, { access_token: data.session.access_token, refresh_token: data.session.refresh_token });
  return { ok: true };
}
