import { createClient } from '@supabase/supabase-js';

// Server-side Supabase admin client. Never import this from a
// client component — the service role key must stay on the server.
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const service = process.env.SUPABASE_SERVICE_ROLE_KEY;

export const SUPABASE_CONFIGURED = Boolean(url && anon && service);

let adminClient = null;
let anonClient = null;

export function supabaseAdmin() {
  if (!SUPABASE_CONFIGURED) return null;
  if (!adminClient) {
    adminClient = createClient(url, service, { auth: { autoRefreshToken: false, persistSession: false } });
  }
  return adminClient;
}

export function supabaseAnon() {
  if (!SUPABASE_CONFIGURED) return null;
  if (!anonClient) anonClient = createClient(url, anon, { auth: { autoRefreshToken: false, persistSession: false } });
  return anonClient;
}
