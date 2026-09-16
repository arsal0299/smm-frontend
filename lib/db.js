// ============================================================================
// UNIFIED DATA LAYER — every API route talks ONLY to this file.
// Mode A (real): Supabase Postgres + provider client, worker-driven updates.
// Mode B (demo): in-memory store with simulated provider (previews).
// ============================================================================
import { SUPABASE_CONFIGURED, supabaseAdmin } from './supabase-server';
import { getStore, simulateOrderLifecycle, simulateChatReply, notify, recalcVip, audit } from './store';
import { priceForUser, resolveMarginPercent, tierName } from './pricing';
import { provider, PROVIDER_CONFIGURED, userFacingError } from './provider';
import { uid, round2, nowISO } from './format';

const DEMO = !SUPABASE_CONFIGURED;
const sb = () => supabaseAdmin();

// ---------------------------------------------------------------------------
// helpers
// ---------------------------------------------------------------------------
export function sanitizeUser(u) {
  if (!u) return null;
  const { password, _tokens, ...rest } = u;
  return rest;
}

function vipOfStore(store, user) {
  const id = user?.vip_tier_id || 1;
  return store.vip_tiers.find((t) => t.id === id) || store.vip_tiers[0];
}

async function vipOfSb(userId) {
  const { data } = await sb().from('vip_tiers').select('*').order('min_total_spend', { ascending: true });
  const u = (await sb().from('app_users').select('vip_tier_id, total_spend').eq('id', userId).maybeSingle()).data;
  return (data || []).find((t) => t.id === (u?.vip_tier_id ?? 1)) || (data || [])[0] || null;
}

export async function getSettings() {
  if (DEMO) return getStore().settings;
  const { data } = await sb().from('platform_settings').select('*').eq('id', 1).maybeSingle();
  return data || {};
}

export async function updateSettings(patch, adminId) {
  if (DEMO) {
    const store = getStore();
    const old = { ...store.settings };
    Object.assign(store.settings, patch, { updated_at: nowISO(), updated_by: adminId });
    audit(store, adminId, 'update_settings', 'platform_settings.id=1', old, store.settings);
    return store.settings;
  }
  const old = (await sb().from('platform_settings').select('*').eq('id', 1).maybeSingle()).data;
  const { data } = await sb().from('platform_settings').update({ ...patch, updated_at: nowISO(), updated_by: adminId }).eq('id', 1).select().single();
  await writeAudit(adminId, 'update_settings', 'platform_settings.id=1', old, data);
  return data;
}

export async function writeAudit(adminId, action, target, oldValue, newValue) {
  if (DEMO) return audit(getStore(), adminId, action, target, oldValue, newValue);
  await sb().from('admin_audit_log').insert({ admin_id: adminId, action, target: target || null, old_value: oldValue ?? null, new_value: newValue ?? null });
}

// ---------------------------------------------------------------------------
// catalog
// ---------------------------------------------------------------------------
function joinCatalogStore(store) {
  return store.services.map((s) => ({
    id: s.id,
    service_type: s.service_type,
    service_name: s.service_name,
    enabled_on_site: s.enabled_on_site,
    default_margin_percent: s.default_margin_percent,
    countries: store.countries
      .map((c) => {
        const tiers = store.tiers
          .filter((t) => t.service_id === s.id && t.country_id === c.id)
          .sort((a, b) => a.tier_number - b.tier_number)
          .map((t) => ({ ...t }));
        return { id: c.id, mrf_country_id: c.mrf_country_id, name: c.name, code: c.code, flag_emoji: c.flag_emoji, default_margin_percent: c.default_margin_percent, tiers };
      })
      .filter((c) => c.tiers.length > 0),
  }));
}

async function fetchCatalogSb() {
  const [services, countries, tiers] = await Promise.all([
    sb().from('services').select('*').order('id'),
    sb().from('countries').select('*').order('id'),
    sb().from('service_country_tiers').select('*').order('tier_number'),
  ]);
  return (services.data || []).map((s) => ({
    ...s,
    countries: (countries.data || [])
      .map((c) => ({
        ...c,
        tiers: (tiers.data || []).filter((t) => t.service_id === s.id && t.country_id === c.id),
      }))
      .filter((c) => c.tiers.length > 0),
  }));
}

// Public catalog for the Buy page — prices computed for THIS user (VIP applied).
export async function getCatalogForUser(user) {
  const settings = await getSettings();
  const vip = user ? (DEMO ? vipOfStore(getStore(), user) : await vipOfSb(user.id)) : null;
  const raw = DEMO ? joinCatalogStore(getStore()) : await fetchCatalogSb();

  const services = raw
    .filter((s) => s.enabled_on_site)
    .map((s) => ({
      id: s.id,
      service_type: s.service_type,
      service_name: s.service_name,
      countries: (s.countries || [])
        .filter((c) => c.tiers.some((t) => t.is_active !== false))
        .map((c) => ({
          id: c.id,
          mrf_country_id: c.mrf_country_id,
          name: c.name,
          code: c.code,
          flag_emoji: c.flag_emoji,
          tiers: (c.tiers || [])
            .filter((t) => t.is_active !== false)
            .map((t) => {
              const p = priceForUser({ tierRow: t, country: c, service: s, settings, vip });
              return { tier_number: t.tier_number, tier_rank: t.tier_rank || tierName(t.tier_number), price: p.price, cashback: p.cashback, base: DEMO ? undefined : t.mrf_base_price };
            }),
        })),
    }));
  return { services, vip, settings: publicSettings(settings) };
}

export function publicSettings(s) {
  if (!s) return {};
  const { maintenance_message, ...rest } = s;
  return {
    site_name: s.site_name,
    seo_title: s.seo_title,
    seo_meta_description: s.seo_meta_description,
    seo_keywords: s.seo_keywords,
    support_whatsapp_number: s.support_whatsapp_number,
    loading_style: s.loading_style,
    loading_gif_url: s.loading_gif_url,
    maintenance_mode: s.maintenance_mode,
    otp_wait_timeout_seconds: s.otp_wait_timeout_seconds,
    cancel_lock_seconds: s.cancel_lock_seconds,
    referral_commission_percent: s.referral_commission_percent,
    referral_min_payout: s.referral_min_payout,
  };
}

// full admin catalog with margins + enabled flags
export async function getAdminCatalog() {
  const raw = DEMO ? joinCatalogStore(getStore()) : await fetchCatalogSb();
  return raw;
}

export async function setMarginLevel({ level, id, value }, adminId) {
  const val = value === '' || value == null ? null : Number(value);
  if (DEMO) {
    const store = getStore();
    let row, old;
    if (level === 'service') { row = store.services.find((s) => s.id === id); old = row.default_margin_percent; row.default_margin_percent = val; }
    else if (level === 'country') { row = store.countries.find((c) => c.id === id); old = row.default_margin_percent; row.default_margin_percent = val; }
    else { row = store.tiers.find((t) => t.id === id); old = row.margin_override_percent; row.margin_override_percent = val; }
    audit(store, adminId, `set_${level}_margin`, `${level}#${id}`, old, val);
    return { ok: true };
  }
  const table = level === 'service' ? 'services' : level === 'country' ? 'countries' : 'service_country_tiers';
  const col = level === 'tier' ? 'margin_override_percent' : 'default_margin_percent';
  const old = (await sb().from(table).select('*').eq('id', id).maybeSingle()).data;
  const { error } = await sb().from(table).update({ [col]: val }).eq('id', id);
  if (error) return { error: 'Could not save the margin.' };
  await writeAudit(adminId, `set_${level}_margin`, `${table}.id=${id}`, old?.[col], val);
  return { ok: true };
}

export async function toggleCatalogItem({ kind, id, enabled }, adminId) {
  const col = kind === 'service' ? 'enabled_on_site' : kind === 'tier' ? 'is_active' : 'enabled_on_site';
  const table = kind === 'service' ? 'services' : kind === 'tier' ? 'service_country_tiers' : 'countries';
  if (DEMO) {
    const store = getStore();
    const arr = kind === 'service' ? store.services : kind === 'tier' ? store.tiers : store.countries;
    const row = arr.find((r) => r.id === id);
    if (!row) return { error: 'Not found' };
    const old = row[col]; row[col] = enabled;
    audit(store, adminId, `toggle_${kind}`, `${table}.id=${id}`, old, enabled);
    return { ok: true };
  }
  const { error } = await sb().from(table).update({ [col]: enabled }).eq('id', id);
  if (error) return { error: 'Could not update.' };
  await writeAudit(adminId, `toggle_${kind}`, `${table}.id=${id}`, null, enabled);
  return { ok: true };
}

export async function syncCatalog(adminId) {
  if (DEMO) {
    const store = getStore();
    // small deterministic-ish price shuffle to simulate a fresh provider sync
    for (const t of store.tiers) {
      t.mrf_base_price = round2(Math.max(8, t.mrf_base_price * (0.97 + Math.random() * 0.06)));
      t.last_synced_at = nowISO();
    }
    store.provider_balance = round2(Math.max(400, store.provider_balance - 120 + Math.random() * 240));
    audit(store, adminId, 'sync_catalog', 'service_country_tiers', null, { synced: store.tiers.length });
    return { ok: true, synced: store.tiers.length };
  }
  if (!PROVIDER_CONFIGURED) return { error: 'Provider sync is not configured on this deployment.' };
  try {
    let updated = 0;
    const servicesRes = await sb().from('services').select('id, service_type');
    for (const s of servicesRes.data || []) {
      const data = await provider.listServiceCountries(s.service_type);
      for (const c of data.countries || []) {
        const country = (await sb().from('countries').select('id').eq('mrf_country_id', c.countryId).maybeSingle()).data;
        if (!country) continue;
        for (const t of c.tiers || []) {
          const existing = (await sb().from('service_country_tiers').select('id').match({ service_id: s.id, country_id: country.id, tier_number: t.tierNumber }).maybeSingle()).data;
          if (existing) {
            await sb().from('service_country_tiers').update({ mrf_base_price: t.price, tier_rank: t.rank, is_active: true, last_synced_at: nowISO() }).eq('id', existing.id);
          } else {
            await sb().from('service_country_tiers').insert({ service_id: s.id, country_id: country.id, tier_number: t.tierNumber, tier_rank: t.rank, mrf_base_price: t.price, is_active: true, last_synced_at: nowISO() });
          }
          updated++;
        }
      }
    }
    await writeAudit(adminId, 'sync_catalog', 'service_country_tiers', null, { updated });
    return { ok: true, synced: updated };
  } catch (e) {
    return { error: userFacingError(e) };
  }
}

// ---------------------------------------------------------------------------
// wallet
// ---------------------------------------------------------------------------
async function debitWallet(user, amount, type, orderId) {
  if (DEMO) {
    const store = getStore();
    user.wallet_balance = round2(Number(user.wallet_balance) - amount);
    store.wallet_transactions.unshift({ id: uid(), user_id: user.id, order_id: orderId, type, amount: -round2(amount), balance_after: user.wallet_balance, created_at: nowISO() });
    return;
  }
  const admin = sb();
  const { data: newBal } = await admin.rpc('adjust_wallet', { p_user_id: user.id, p_delta: -amount }).single();
  await admin.from('wallet_transactions').insert({ user_id: user.id, order_id: orderId, type, amount: -round2(amount), balance_after: newBal });
}

export async function creditWallet(userId, amount, type, orderId) {
  if (DEMO) {
    const store = getStore();
    const u = store.users.find((x) => x.id === userId);
    u.wallet_balance = round2(Number(u.wallet_balance) + amount);
    store.wallet_transactions.unshift({ id: uid(), user_id: userId, order_id: orderId || null, type, amount: round2(amount), balance_after: u.wallet_balance, created_at: nowISO() });
    return;
  }
  const admin = sb();
  const { data: newBal } = await admin.rpc('adjust_wallet', { p_user_id: userId, p_delta: round2(amount) }).single();
  await admin.from('wallet_transactions').insert({ user_id: userId, order_id: orderId || null, type, amount: round2(amount), balance_after: newBal });
}

export async function walletData(user) {
  if (DEMO) {
    const store = getStore();
    const txns = store.wallet_transactions.filter((t) => t.user_id === user.id).slice(0, 100);
    const topups = store.topups.filter((t) => t.user_id === user.id);
    return { balance: user.wallet_balance, transactions: txns, topups };
  }
  const [txn, tops, me] = await Promise.all([
    sb().from('wallet_transactions').select('*').eq('user_id', user.id).order('created_at', { ascending: false }).limit(100),
    sb().from('topup_requests').select('*').eq('user_id', user.id).order('created_at', { ascending: false }).limit(30),
    sb().from('app_users').select('wallet_balance').eq('id', user.id).maybeSingle(),
  ]);
  return { balance: me.data?.wallet_balance ?? 0, transactions: txn.data || [], topups: tops.data || [] };
}

export async function requestTopup(user, { amount, method, reference }) {
  if (DEMO) {
    const store = getStore();
    store.topups.unshift({ id: uid(), user_id: user.id, user_name: user.full_name, amount: round2(amount), method, reference, status: 'pending', created_at: nowISO() });
    return { ok: true };
  }
  await sb().from('topup_requests').insert({ user_id: user.id, amount: round2(amount), method, reference, status: 'pending' });
  return { ok: true };
}

// ---------------------------------------------------------------------------
// orders
// ---------------------------------------------------------------------------
function serializeOrderStore(store, o, { withUser = false } = {}) {
  const s = store.services.find((x) => x.id === o.service_id);
  const c = store.countries.find((x) => x.id === o.country_id);
  const out = {
    id: o.id,
    status: o.status,
    otp_code: o.otp_code,
    phone_number: o.phone_number,
    tier_number: o.tier_number,
    tier_rank: o.tier_rank,
    sold_price: o.sold_price,
    created_at: o.created_at,
    expires_at: o.expires_at,
    cancel_locked_until: o.cancel_locked_until,
    completed_at: o.completed_at,
    refunded: o.refunded,
    service: s ? { id: s.id, service_type: s.service_type, service_name: s.service_name } : null,
    country: c ? { id: c.id, name: c.name, code: c.code, flag_emoji: c.flag_emoji } : null,
  };
  if (withUser) {
    const u = store.users.find((x) => x.id === o.user_id);
    out.user = u ? { id: u.id, full_name: u.full_name, email: u.email } : null;
    out.provider_ref = o.provider_order_id;
    out.cost_price = o.cost_price;
    out.user_id = o.user_id;
  }
  return out;
}

export async function createOrder(user, { serviceType, countryId, tierNumber }) {
  const settings = await getSettings();
  const store = DEMO ? getStore() : null;

  // resolve combo
  let service, country, tierRow;
  if (DEMO) {
    service = store.services.find((s) => s.service_type === serviceType && s.enabled_on_site);
    country = store.countries.find((c) => c.mrf_country_id === Number(countryId));
    tierRow = service && country ? store.tiers.find((t) => t.service_id === service.id && t.country_id === country.id && t.tier_number === Number(tierNumber) && t.is_active) : null;
  } else {
    service = (await sb().from('services').select('*').eq('service_type', serviceType).eq('enabled_on_site', true).maybeSingle()).data;
    country = (await sb().from('countries').select('*').eq('mrf_country_id', Number(countryId)).maybeSingle()).data;
    tierRow = service && country
      ? (await sb().from('service_country_tiers').select('*').match({ service_id: service.id, country_id: country.id, tier_number: Number(tierNumber) }).eq('is_active', true).maybeSingle()).data
      : null;
  }
  if (!service || !country || !tierRow) return { error: 'That combination is not available right now.' };

  const vip = DEMO ? vipOfStore(store, user) : await vipOfSb(user.id);
  const p = priceForUser({ tierRow, country, service, settings, vip });
  const balance = DEMO ? Number(user.wallet_balance) : Number((await sb().from('app_users').select('wallet_balance').eq('id', user.id).maybeSingle()).data?.wallet_balance || 0);
  if (balance < p.price) return { error: 'Your wallet balance is too low for this order. Please top up first.' };

  // buy from provider (server-side only) — the EXACT tier is always sent
  let phoneNumber, providerOrderId, expiresAt, costPrice;
  if (SUPABASE_CONFIGURED && PROVIDER_CONFIGURED) {
    try {
      const res = await provider.createOrder({ service: service.service_type, countryId: Number(countryId), tierNumber: Number(tierNumber) });
      providerOrderId = res.orderId;
      phoneNumber = res.phoneNumber;
      expiresAt = res.expiresAt || new Date(Date.now() + (settings.otp_wait_timeout_seconds || 300) * 1000).toISOString();
      costPrice = res.price ?? tierRow.mrf_base_price;
    } catch (e) {
      return { error: userFacingError(e) };
    }
  } else {
    providerOrderId = 'SIM-' + Math.random().toString(36).slice(2, 12).toUpperCase();
    phoneNumber = country.code + ' ' + Math.floor(3000000000 + Math.random() * 999999999);
    expiresAt = new Date(Date.now() + (settings.otp_wait_timeout_seconds || 300) * 1000).toISOString();
    costPrice = tierRow.mrf_base_price;
  }

  const now = new Date();
  const order = {
    id: uid(),
    provider_order_id: providerOrderId,
    user_id: user.id,
    service_id: service.id,
    country_id: country.id,
    tier_number: Number(tierNumber),
    tier_rank: tierRow.tier_rank || tierName(Number(tierNumber)),
    phone_number: phoneNumber,
    cost_price: round2(costPrice),
    sold_price: p.price,
    status: 'pending',
    otp_code: null,
    cancel_locked_until: new Date(now.getTime() + (settings.cancel_lock_seconds || 17) * 1000).toISOString(),
    expires_at: expiresAt,
    created_at: now.toISOString(),
    completed_at: null,
    refunded: false,
  };

  await debitWallet(user, p.price, 'purchase', order.id);

  if (DEMO) {
    store.orders.unshift(order);
    notify(store, user.id, 'Order placed', `${order.tier_rank} ${service.service_name} for ${country.name} — ${phoneNumber}`);
    simulateOrderLifecycle(store, order);
    return { order: serializeOrderStore(store, order) };
  }

  const { data: inserted, error } = await sb().from('orders').insert({
    id: order.id, provider_order_id: providerOrderId, user_id: user.id, service_id: service.id, country_id: country.id,
    tier_number: order.tier_number, tier_rank: order.tier_rank, phone_number: phoneNumber, cost_price: order.cost_price,
    sold_price: p.price, status: 'pending', cancel_locked_until: order.cancel_locked_until, expires_at: expiresAt,
  }).select('*, services(*), countries(*)').single();
  if (error) {
    // rollback wallet on insert failure
    await creditWallet(user.id, p.price, 'refund', order.id);
    return { error: 'Could not place the order. Your balance was restored — please retry.' };
  }
  await notifySb(user.id, 'Order placed', `${order.tier_rank} ${service.service_name} for ${country.name} — ${phoneNumber}`);
  return { order: serializeOrderSb(inserted) };
}

function serializeOrderSb(o, { withUser = false } = {}) {
  const out = {
    id: o.id,
    status: o.status,
    otp_code: o.otp_code,
    phone_number: o.phone_number,
    tier_number: o.tier_number,
    tier_rank: o.tier_rank,
    sold_price: Number(o.sold_price),
    created_at: o.created_at,
    expires_at: o.expires_at,
    cancel_locked_until: o.cancel_locked_until,
    completed_at: o.completed_at,
    refunded: o.refunded,
    service: o.services ? { id: o.services.id, service_type: o.services.service_type, service_name: o.services.service_name } : null,
    country: o.countries ? { id: o.countries.id, name: o.countries.name, code: o.countries.code, flag_emoji: o.countries.flag_emoji } : null,
  };
  if (withUser && o.app_users) {
    out.user = { id: o.app_users.id, full_name: o.app_users.full_name, email: o.app_users.email };
    out.provider_ref = o.provider_order_id;
    out.cost_price = Number(o.cost_price);
    out.user_id = o.user_id;
  }
  return out;
}

const ORDER_EMBED = '*, services(*), countries(*), app_users(id, full_name, email)';

export async function getOrder(orderId, user) {
  if (DEMO) {
    const store = getStore();
    const o = store.orders.find((x) => x.id === orderId);
    if (!o) return null;
    if (user.role === 'user' && o.user_id !== user.id) return null;
    return serializeOrderStore(store, o, { withUser: user.role !== 'user' });
  }
  let q = sb().from('orders').select(ORDER_EMBED).eq('id', orderId);
  if (user.role === 'user') q = q.eq('user_id', user.id);
  const { data } = await q.maybeSingle();
  return data ? serializeOrderSb(data, { withUser: user.role !== 'user' }) : null;
}

export async function listUserOrders(user, { search = '', status = '' } = {}) {
  if (DEMO) {
    const store = getStore();
    let rows = store.orders.filter((o) => o.user_id === user.id);
    if (status) rows = rows.filter((o) => o.status === status);
    const list = rows.map((o) => serializeOrderStore(store, o));
    const q = search.toLowerCase();
    const filtered = q
      ? list.filter((o) => (o.phone_number || '').includes(q) || o.service?.service_name?.toLowerCase().includes(q) || o.country?.name?.toLowerCase().includes(q))
      : list;
    return filtered;
  }
  let q = sb().from('orders').select('*, services(*), countries(*)').eq('user_id', user.id).order('created_at', { ascending: false }).limit(300);
  if (status) q = q.eq('status', status);
  const { data } = await q;
  let list = (data || []).map((o) => serializeOrderSb(o));
  const s = search.toLowerCase();
  if (s) list = list.filter((o) => (o.phone_number || '').includes(s) || o.service?.service_name?.toLowerCase().includes(s) || o.country?.name?.toLowerCase().includes(s));
  return list;
}

// Shared cancel logic (user owns order, or admin). Enforces the lock and the
// no-cancel-after-OTP rule server-side — not just in the UI.
export async function cancelOrder(orderId, actor, { force = false } = {}) {
  const settings = await getSettings();

  if (DEMO) {
    const store = getStore();
    const o = store.orders.find((x) => x.id === orderId);
    if (!o) return { error: 'Order not found.' };
    if (actor.role === 'user' && o.user_id !== actor.id) return { error: 'Order not found.' };
    if (['completed', 'active'].includes(o.status) && o.otp_code) return { error: 'The code has already arrived — this order can no longer be cancelled.' };
    if (!['pending', 'active'].includes(o.status)) return { error: 'This order is already closed.' };
    if (!force && new Date(o.cancel_locked_until) > new Date()) return { error: 'Cancel unlocks a few seconds after purchase — please wait for the timer.' };

    if (SUPABASE_CONFIGURED && PROVIDER_CONFIGURED) {
      try { await provider.cancelOrder(o.provider_order_id); } catch (e) { return { error: userFacingError(e) }; }
    }
    o.status = 'cancelled';
    o.refunded = true;
    await creditWallet(o.user_id, o.sold_price, 'refund', o.id);
    notify(store, o.user_id, 'Order cancelled — refunded', `${o.tier_rank} order was cancelled and Rs ${o.sold_price} was returned to your wallet.`);
    if (actor.role !== 'user') audit(store, actor.id, 'cancel_order', `orders.id=${o.id}`, { status: 'pending' }, { status: 'cancelled', refunded: true });
    return { ok: true, order: serializeOrderStore(store, o, { withUser: true }) };
  }

  const o = (await sb().from('orders').select(ORDER_EMBED).eq('id', orderId).maybeSingle()).data;
  if (!o) return { error: 'Order not found.' };
  if (actor.role === 'user' && o.user_id !== actor.id) return { error: 'Order not found.' };
  if (['completed', 'active'].includes(o.status) && o.otp_code) return { error: 'The code has already arrived — this order can no longer be cancelled.' };
  if (!['pending', 'active'].includes(o.status)) return { error: 'This order is already closed.' };
  if (!force && new Date(o.cancel_locked_until) > new Date()) return { error: 'Cancel unlocks a few seconds after purchase — please wait for the timer.' };

  if (PROVIDER_CONFIGURED) {
    try { await provider.cancelOrder(o.provider_order_id); } catch (e) { return { error: userFacingError(e) }; }
  }
  const { data: upd, error } = await sb().from('orders').update({ status: 'cancelled', refunded: true }).eq('id', o.id).select(ORDER_EMBED).single();
  if (error) return { error: 'Could not cancel right now.' };
  await creditWallet(o.user_id, Number(o.sold_price), 'refund', o.id);
  await notifySb(o.user_id, 'Order cancelled — refunded', `${o.tier_rank} order was cancelled and Rs ${o.sold_price} was returned to your wallet.`);
  if (actor.role !== 'user') await writeAudit(actor.id, 'cancel_order', `orders.id=${o.id}`, { status: o.status }, { status: 'cancelled', refunded: true });
  return { ok: true, order: serializeOrderSb(upd, { withUser: true }) };
}

// Worker / demo sweep: auto-expire + auto-refund pending orders past expiry.
export async function sweepExpiredOrders() {
  if (DEMO) {
    const store = getStore();
    const now = Date.now();
    for (const o of store.orders.filter((x) => ['pending'].includes(x.status) && new Date(x.expires_at) < new Date(now))) {
      o.status = 'expired';
      o.refunded = true;
      await creditWallet(o.user_id, o.sold_price, 'refund', o.id);
      notify(store, o.user_id, 'No code received — auto refund', `${o.tier_rank} order expired and Rs ${o.sold_price} was returned to your wallet automatically.`);
    }
    return;
  }
  const { data } = await sb().from('orders').select('*').eq('status', 'pending').lt('expires_at', new Date().toISOString());
  for (const o of data || []) {
    await sb().from('orders').update({ status: 'expired', refunded: true }).eq('id', o.id);
    await creditWallet(o.user_id, Number(o.sold_price), 'refund', o.id);
    await notifySb(o.user_id, 'No code received — auto refund', `${o.tier_rank} order expired and Rs ${o.sold_price} was returned to your wallet automatically.`);
  }
}

// Called when an order completes: first-order referral bonus + spend tracking.
export async function onOrderCompleted(orderRow) {
  // total spend + VIP recalc
  if (DEMO) {
    const store = getStore();
    const u = store.users.find((x) => x.id === orderRow.user_id);
    if (u) { u.total_spend = round2(Number(u.total_spend) + Number(orderRow.sold_price)); recalcVip(store, u.id); }
    const ref = store.referrals.find((r) => r.referred_id === orderRow.user_id && r.status === 'pending');
    if (ref) {
      ref.status = 'credited';
      await creditWallet(ref.referrer_id, ref.bonus_amount, 'referral_bonus', null);
      notify(store, ref.referrer_id, 'Referral bonus credited', `Your invite earned you Rs ${ref.bonus_amount}.`);
    }
    return;
  }
  const admin = sb();
  await admin.rpc('bump_total_spend', { p_user_id: orderRow.user_id, p_amount: Number(orderRow.sold_price) });
  const u = (await admin.from('app_users').select('total_spend, vip_tier_id').eq('id', orderRow.user_id).maybeSingle()).data;
  if (u) {
    const tiers = (await admin.from('vip_tiers').select('*').order('min_total_spend')).data || [];
    const eligible = tiers.filter((t) => Number(u.total_spend) >= Number(t.min_total_spend)).sort((a, b) => b.min_total_spend - a.min_total_spend)[0];
    if (eligible && eligible.id !== u.vip_tier_id) await admin.from('app_users').update({ vip_tier_id: eligible.id }).eq('id', orderRow.user_id);
  }
  const ref = (await admin.from('referrals').select('*').eq('referred_id', orderRow.user_id).eq('status', 'pending').maybeSingle()).data;
  if (ref) {
    await admin.from('referrals').update({ status: 'credited' }).eq('id', ref.id);
    await creditWallet(ref.referrer_id, Number(ref.bonus_amount), 'referral_bonus', null);
    await notifySb(ref.referrer_id, 'Referral bonus credited', `Your invite earned you Rs ${ref.bonus_amount}.`);
  }
}

// VIP cashback on completion
export async function grantCashback(orderRow) {
  const vip = DEMO ? vipOfStore(getStore(), getStore().users.find((u) => u.id === orderRow.user_id)) : await vipOfSb(orderRow.user_id);
  const pct = vip ? Number(vip.cashback_percent || 0) : 0;
  if (pct <= 0) return;
  const amount = round2((Number(orderRow.sold_price) * pct) / 100);
  if (amount <= 0) return;
  await creditWallet(orderRow.user_id, amount, 'cashback', orderRow.id);
}

export async function notifySb(userId, title, body) {
  if (DEMO) return;
  await sb().from('notifications').insert({ user_id: userId, title, body });
}

// ---------------------------------------------------------------------------
// admin: orders / users / overview
// ---------------------------------------------------------------------------
export async function adminListOrders({ search = '', status = '' } = {}) {
  if (DEMO) {
    const store = getStore();
    let rows = [...store.orders];
    if (status) rows = rows.filter((o) => o.status === status);
    const list = rows.map((o) => serializeOrderStore(store, o, { withUser: true }));
    const s = search.toLowerCase();
    return s ? list.filter((o) => (o.phone_number || '').includes(s) || o.user?.full_name?.toLowerCase().includes(s) || o.user?.email?.toLowerCase().includes(s)) : list;
  }
  let q = sb().from('orders').select(ORDER_EMBED).order('created_at', { ascending: false }).limit(300);
  if (status) q = q.eq('status', status);
  const { data } = await q;
  let list = (data || []).map((o) => serializeOrderSb(o, { withUser: true }));
  const s = search.toLowerCase();
  if (s) list = list.filter((o) => (o.phone_number || '').includes(s) || o.user?.full_name?.toLowerCase().includes(s) || o.user?.email?.toLowerCase().includes(s));
  return list;
}

export async function adminRefund(orderId, adminUser) {
  if (DEMO) {
    const store = getStore();
    const o = store.orders.find((x) => x.id === orderId);
    if (!o) return { error: 'Order not found.' };
    if (o.refunded) return { error: 'Already refunded.' };
    o.refunded = true;
    if (o.status === 'pending' || o.status === 'active') o.status = 'cancelled';
    await creditWallet(o.user_id, o.sold_price, 'refund', o.id);
    audit(store, adminUser.id, 'manual_refund', `orders.id=${o.id}`, { refunded: false }, { refunded: true, amount: o.sold_price });
    return { ok: true };
  }
  const o = (await sb().from('orders').select('*').eq('id', orderId).maybeSingle()).data;
  if (!o) return { error: 'Order not found.' };
  if (o.refunded) return { error: 'Already refunded.' };
  await sb().from('orders').update({ refunded: true, status: o.status === 'pending' || o.status === 'active' ? 'cancelled' : o.status }).eq('id', o.id);
  await creditWallet(o.user_id, Number(o.sold_price), 'refund', o.id);
  await writeAudit(adminUser.id, 'manual_refund', `orders.id=${o.id}`, { refunded: false }, { refunded: true, amount: o.sold_price });
  return { ok: true };
}

export async function adminListUsers(search = '') {
  if (DEMO) {
    const store = getStore();
    let rows = store.users.map((u) => ({ ...sanitizeUser(u), order_count: store.orders.filter((o) => o.user_id === u.id).length }));
    const s = search.toLowerCase();
    if (s) rows = rows.filter((u) => u.full_name?.toLowerCase().includes(s) || u.email?.toLowerCase().includes(s));
    return rows;
  }
  let q = sb().from('app_users').select('*').order('created_at', { ascending: false }).limit(500);
  const { data } = await q;
  let rows = (data || []).map((u) => ({ ...sanitizeUser(u) }));
  const s = search.toLowerCase();
  if (s) rows = rows.filter((u) => u.full_name?.toLowerCase().includes(s) || u.email?.toLowerCase().includes(s));
  return rows;
}

export async function adminUpdateUser({ userId, action, value }, adminUser) {
  if (DEMO) {
    const store = getStore();
    const u = store.users.find((x) => x.id === userId);
    if (!u) return { error: 'User not found.' };
    if (action === 'ban') { audit(store, adminUser.id, 'ban_user', `app_users.id=${u.id}`, u.status, 'banned'); u.status = 'banned'; }
    if (action === 'unban') { audit(store, adminUser.id, 'unban_user', `app_users.id=${u.id}`, u.status, 'active'); u.status = 'active'; }
    if (action === 'adjust') {
      const old = u.wallet_balance;
      await creditWallet(u.id, round2(Number(value)), 'admin_adjustment', null);
      audit(store, adminUser.id, 'adjust_balance', `app_users.id=${u.id}`, old, u.wallet_balance);
    }
    return { ok: true };
  }
  if (action === 'ban' || action === 'unban') {
    const status = action === 'ban' ? 'banned' : 'active';
    await sb().from('app_users').update({ status }).eq('id', userId);
    await writeAudit(adminUser.id, `${action}_user`, `app_users.id=${userId}`, null, status);
  }
  if (action === 'adjust') {
    const old = (await sb().from('app_users').select('wallet_balance').eq('id', userId).maybeSingle()).data?.wallet_balance;
    await creditWallet(userId, round2(Number(value)), 'admin_adjustment', null);
    await writeAudit(adminUser.id, 'adjust_balance', `app_users.id=${userId}`, old, Number(old) + Number(value));
  }
  return { ok: true };
}

export async function adminCreateSubAdmin({ email, full_name, password, role }, adminUser) {
  if (DEMO) {
    const store = getStore();
    if (store.users.some((u) => u.email === email)) return { error: 'Email already exists.' };
    store.users.push({
      id: uid(), email, password, full_name, wallet_balance: 0, role: role || 'support', status: 'active',
      referral_code: 'VLT-' + Math.random().toString(36).slice(2, 8).toUpperCase(), referred_by: null,
      total_spend: 0, vip_tier_id: 1, two_fa_enabled: false, last_seen: null, created_at: nowISO(),
    });
    audit(store, adminUser.id, 'create_subadmin', `app_users.email=${email}`, null, { role: role || 'support' });
    return { ok: true };
  }
  const { data, error } = await sb().auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { full_name } });
  if (error) return { error: 'Could not create the account (email may already exist).' };
  await sb().from('app_users').upsert({ id: data.user.id, email, full_name, role: role || 'support', status: 'active', wallet_balance: 0 });
  await writeAudit(adminUser.id, 'create_subadmin', `app_users.email=${email}`, null, { role: role || 'support' });
  return { ok: true };
}

export async function adminOverview() {
  if (DEMO) {
    const store = getStore();
    const today = new Date().setHours(0, 0, 0, 0);
    const completed = store.orders.filter((o) => o.status === 'completed');
    const revenue = completed.reduce((a, o) => a + Number(o.sold_price), 0);
    const cost = completed.reduce((a, o) => a + Number(o.cost_price || 0), 0);
    return {
      users: store.users.length,
      orders_today: store.orders.filter((o) => new Date(o.created_at).getTime() >= today).length,
      revenue: round2(revenue),
      profit: round2(revenue - cost),
      wallet_liability: round2(store.users.reduce((a, u) => a + Number(u.wallet_balance), 0)),
      pending_orders: store.orders.filter((o) => ['pending', 'active'].includes(o.status)).length,
      pending_topups: store.topups.filter((t) => t.status === 'pending').length,
      open_tickets: store.tickets.filter((t) => t.status === 'open').length,
      unread_chats: store.chat_threads.filter((t) => t.unread_by_admin).length,
    };
  }
  const [users, orders, tops, tickets, chats] = await Promise.all([
    sb().from('app_users').select('id, wallet_balance, created_at'),
    sb().from('orders').select('sold_price, cost_price, status, created_at').order('created_at', { ascending: false }).limit(1000),
    sb().from('topup_requests').select('status'),
    sb().from('support_tickets').select('status'),
    sb().from('chat_threads').select('unread_by_admin'),
  ]);
  const today = new Date().setHours(0, 0, 0, 0);
  const completed = (orders.data || []).filter((o) => o.status === 'completed');
  const revenue = completed.reduce((a, o) => a + Number(o.sold_price), 0);
  const cost = completed.reduce((a, o) => a + Number(o.cost_price || 0), 0);
  return {
    users: (users.data || []).length,
    orders_today: (orders.data || []).filter((o) => new Date(o.created_at).getTime() >= today).length,
    revenue: round2(revenue),
    profit: round2(revenue - cost),
    wallet_liability: round2((users.data || []).reduce((a, u) => a + Number(u.wallet_balance || 0), 0)),
    pending_orders: (orders.data || []).filter((o) => ['pending', 'active'].includes(o.status)).length,
    pending_topups: (tops.data || []).filter((t) => t.status === 'pending').length,
    open_tickets: (tickets.data || []).filter((t) => t.status === 'open').length,
    unread_chats: (chats.data || []).filter((t) => t.unread_by_admin).length,
  };
}

export async function latestHealth() {
  if (DEMO) {
    const store = getStore();
    const byType = {};
    for (const row of store.system_health_logs) if (!byType[row.check_type]) byType[row.check_type] = row;
    return Object.values(byType);
  }
  const { data } = await sb().from('system_health_logs').select('*').order('checked_at', { ascending: false }).limit(60);
  const byType = {};
  for (const row of data || []) if (!byType[row.check_type]) byType[row.check_type] = row;
  return Object.values(byType);
}

export async function listAudit(limit = 120) {
  if (DEMO) return getStore().admin_audit_log.slice(0, limit);
  const { data } = await sb().from('admin_audit_log').select('*, app_users(full_name, email)').order('created_at', { ascending: false }).limit(limit);
  return (data || []).map((r) => ({ ...r, admin_name: r.app_users?.full_name || '—' }));
}

// ---------------------------------------------------------------------------
// payments / testimonials / vip / referrals / announcements
// ---------------------------------------------------------------------------
export async function adminListTopups() {
  if (DEMO) return getStore().topups;
  const { data } = await sb().from('topup_requests').select('*, app_users(full_name, email)').order('created_at', { ascending: false }).limit(200);
  return (data || []).map((t) => ({ ...t, user_name: t.app_users?.full_name, email: t.app_users?.email }));
}

export async function adminDecideTopup(id, approve, adminUser) {
  if (DEMO) {
    const store = getStore();
    const t = store.topups.find((x) => x.id === id);
    if (!t || t.status !== 'pending') return { error: 'Request not pending.' };
    t.status = approve ? 'approved' : 'rejected';
    if (approve) await creditWallet(t.user_id, Number(t.amount), 'topup', null);
    audit(store, adminUser.id, 'topup_decision', `topup#${id}`, 'pending', t.status);
    return { ok: true };
  }
  const t = (await sb().from('topup_requests').select('*').eq('id', id).maybeSingle()).data;
  if (!t || t.status !== 'pending') return { error: 'Request not pending.' };
  await sb().from('topup_requests').update({ status: approve ? 'approved' : 'rejected' }).eq('id', id);
  if (approve) await creditWallet(t.user_id, Number(t.amount), 'topup', null);
  await writeAudit(adminUser.id, 'topup_decision', `topup_requests.id=${id}`, 'pending', approve ? 'approved' : 'rejected');
  return { ok: true };
}

export async function publicTestimonials() {
  if (DEMO) {
    const store = getStore();
    return store.testimonials.filter((t) => t.approved).sort((a, b) => (b.featured ? 1 : 0) - (a.featured ? 1 : 0));
  }
  const { data } = await sb().from('testimonials').select('*, app_users(full_name)').eq('approved', true).order('created_at', { ascending: false }).limit(30);
  return (data || []).map((t) => ({ ...t, user_name: t.app_users?.full_name || 'Verified buyer' }));
}

export async function createTestimonial(user, rating, comment) {
  if (DEMO) {
    const store = getStore();
    store.testimonials.unshift({ id: uid(), user_id: user.id, user_name: user.full_name, rating, comment, approved: false, featured: false, created_at: nowISO() });
    return { ok: true };
  }
  await sb().from('testimonials').insert({ user_id: user.id, rating, comment, approved: false, featured: false });
  return { ok: true };
}

export async function adminListTestimonials() {
  if (DEMO) return getStore().testimonials;
  const { data } = await sb().from('testimonials').select('*, app_users(full_name)').order('created_at', { ascending: false }).limit(200);
  return (data || []).map((t) => ({ ...t, user_name: t.app_users?.full_name }));
}

export async function adminModerateTestimonial(id, { approved, featured }, adminUser) {
  if (DEMO) {
    const store = getStore();
    const t = store.testimonials.find((x) => x.id === id);
    if (!t) return { error: 'Not found' };
    const old = { approved: t.approved, featured: t.featured };
    if (approved != null) t.approved = approved;
    if (featured != null) t.featured = featured;
    audit(store, adminUser.id, 'moderate_testimonial', `testimonials.id=${id}`, old, { approved: t.approved, featured: t.featured });
    return { ok: true };
  }
  const patch = {};
  if (approved != null) patch.approved = approved;
  if (featured != null) patch.featured = featured;
  await sb().from('testimonials').update(patch).eq('id', id);
  await writeAudit(adminUser.id, 'moderate_testimonial', `testimonials.id=${id}`, null, patch);
  return { ok: true };
}

export async function vipTiers() {
  if (DEMO) return getStore().vip_tiers;
  const { data } = await sb().from('vip_tiers').select('*').order('min_total_spend');
  return data || [];
}

export async function updateVipTiers(rows, adminUser) {
  if (DEMO) {
    const store = getStore();
    for (const r of rows) {
      const t = store.vip_tiers.find((x) => x.id === r.id);
      if (!t) continue;
      Object.assign(t, {
        min_total_spend: Number(r.min_total_spend), margin_discount_percent: Number(r.margin_discount_percent),
        cashback_percent: Number(r.cashback_percent), priority_support: !!r.priority_support, updated_at: nowISO(),
      });
    }
    audit(store, adminUser.id, 'update_vip_tiers', 'vip_tiers', null, rows);
    return { ok: true };
  }
  for (const r of rows) {
    await sb().from('vip_tiers').update({
      min_total_spend: Number(r.min_total_spend), margin_discount_percent: Number(r.margin_discount_percent),
      cashback_percent: Number(r.cashback_percent), priority_support: !!r.priority_support, updated_at: nowISO(),
    }).eq('id', r.id);
  }
  await writeAudit(adminUser.id, 'update_vip_tiers', 'vip_tiers', null, rows);
  return { ok: true };
}

export async function referralData(user) {
  const settings = await getSettings();
  if (DEMO) {
    const store = getStore();
    const mine = store.referrals.filter((r) => r.referrer_id === user.id);
    const earned = mine.filter((r) => r.status === 'credited').reduce((a, r) => a + Number(r.bonus_amount), 0);
    return {
      code: user.referral_code,
      link: `${user.referral_code}`,
      commission_percent: settings.referral_commission_percent,
      total_referred: mine.length,
      earned: round2(earned),
      pending: mine.filter((r) => r.status === 'pending').length,
      list: mine.map((r) => ({ ...r, who: store.users.find((u) => u.id === r.referred_id)?.full_name || 'New user' })),
    };
  }
  const mine = (await sb().from('referrals').select('*, referred:app_users!referrals_referred_id_fkey(full_name)').eq('referrer_id', user.id)).data || [];
  const earned = mine.filter((r) => r.status === 'credited').reduce((a, r) => a + Number(r.bonus_amount), 0);
  return {
    code: user.referral_code,
    link: user.referral_code,
    commission_percent: settings.referral_commission_percent,
    total_referred: mine.length,
    earned: round2(earned),
    pending: mine.filter((r) => r.status === 'pending').length,
    list: mine.map((r) => ({ ...r, who: r.referred?.full_name || 'New user' })),
  };
}

export async function activeAnnouncement() {
  if (DEMO) return getStore().announcements.find((a) => a.active) || null;
  const { data } = await sb().from('announcements').select('*').eq('active', true).order('created_at', { ascending: false }).limit(1).maybeSingle();
  return data || null;
}

export async function setAnnouncement({ message, active }, adminUser) {
  if (DEMO) {
    const store = getStore();
    store.announcements = store.announcements.map((a) => ({ ...a, active: false }));
    if (active && message) store.announcements.unshift({ id: uid(), message, active: true, created_at: nowISO() });
    audit(store, adminUser.id, 'set_announcement', 'announcements', null, { message, active });
    return { ok: true };
  }
  await sb().from('announcements').update({ active: false }).eq('active', true);
  if (active && message) await sb().from('announcements').insert({ message, active: true });
  await writeAudit(adminUser.id, 'set_announcement', 'announcements', null, { message, active });
  return { ok: true };
}

// ---------------------------------------------------------------------------
// notifications
// ---------------------------------------------------------------------------
export async function listNotifications(user) {
  if (DEMO) return getStore().notifications.filter((n) => n.user_id === user.id).slice(0, 30);
  const { data } = await sb().from('notifications').select('*').eq('user_id', user.id).order('created_at', { ascending: false }).limit(30);
  return data || [];
}

export async function markNotificationsRead(user) {
  if (DEMO) {
    for (const n of getStore().notifications) if (n.user_id === user.id) n.read = true;
    return;
  }
  await sb().from('notifications').update({ read: true }).eq('user_id', user.id);
}

// ---------------------------------------------------------------------------
// chat (custom in-house live chat)
// ---------------------------------------------------------------------------
export async function ensureThread(user) {
  if (DEMO) {
    const store = getStore();
    let t = store.chat_threads.find((x) => x.user_id === user.id);
    if (!t) { t = { id: uid(), user_id: user.id, status: 'open', last_message_at: nowISO(), unread_by_admin: false, unread_by_user: false }; store.chat_threads.unshift(t); }
    return t;
  }
  let t = (await sb().from('chat_threads').select('*').eq('user_id', user.id).maybeSingle()).data;
  if (!t) t = (await sb().from('chat_threads').insert({ user_id: user.id, status: 'open' }).select().single()).data;
  return t;
}

export async function chatDataForUser(user, { markRead = true } = {}) {
  const t = await ensureThread(user);
  if (DEMO) {
    const store = getStore();
    const msgs = store.chat_messages.filter((m) => m.thread_id === t.id).slice(-100);
    if (markRead) t.unread_by_user = false;
    return { thread: { ...t }, messages: msgs };
  }
  const { data: msgs } = await sb().from('chat_messages').select('*').eq('thread_id', t.id).order('created_at').limit(200);
  if (markRead) await sb().from('chat_threads').update({ unread_by_user: false }).eq('id', t.id);
  return { thread: { ...t }, messages: msgs || [] };
}

export async function sendUserChat(user, message) {
  const t = await ensureThread(user);
  const text = String(message || '').trim().slice(0, 1000);
  if (!text) return { error: 'Message is empty.' };
  if (DEMO) {
    const store = getStore();
    store.chat_messages.push({ id: uid(), thread_id: t.id, sender_type: 'user', sender_id: user.id, message: text, created_at: nowISO() });
    t.last_message_at = nowISO();
    t.unread_by_admin = true;
    simulateChatReply(store, t.id); // demo-only support agent reply
    return { ok: true };
  }
  await sb().from('chat_messages').insert({ thread_id: t.id, sender_type: 'user', sender_id: user.id, message: text });
  await sb().from('chat_threads').update({ last_message_at: nowISO(), unread_by_admin: true, status: 'open' }).eq('id', t.id);
  return { ok: true };
}

export async function adminChatThreads() {
  if (DEMO) {
    const store = getStore();
    return store.chat_threads.map((t) => {
      const u = store.users.find((x) => x.id === t.user_id);
      const msgs = store.chat_messages.filter((m) => m.thread_id === t.id);
      return {
        id: t.id, status: t.status, last_message_at: t.last_message_at, unread_by_admin: t.unread_by_admin,
        user: u ? { id: u.id, full_name: u.full_name, email: u.email } : null,
        last_message: msgs.length ? msgs[msgs.length - 1].message : '',
      };
    }).sort((a, b) => new Date(b.last_message_at || 0) - new Date(a.last_message_at || 0));
  }
  const { data } = await sb().from('chat_threads').select('*, app_users(id, full_name, email)').order('last_message_at', { ascending: false, nullsFirst: false }).limit(200);
  const threads = [];
  for (const t of data || []) {
    const { data: last } = await sb().from('chat_messages').select('message').eq('thread_id', t.id).order('created_at', { ascending: false }).limit(1);
    threads.push({
      id: t.id, status: t.status, last_message_at: t.last_message_at, unread_by_admin: t.unread_by_admin,
      user: t.app_users ? { id: t.app_users.id, full_name: t.app_users.full_name, email: t.app_users.email } : null,
      last_message: last?.[0]?.message || '',
    });
  }
  return threads;
}

export async function adminChatMessages(threadId, { markRead = false } = {}) {
  if (DEMO) {
    const store = getStore();
    const msgs = store.chat_messages.filter((m) => m.thread_id === threadId).slice(-200);
    if (markRead) { const t = store.chat_threads.find((x) => x.id === threadId); if (t) t.unread_by_admin = false; }
    return msgs;
  }
  const { data } = await sb().from('chat_messages').select('*').eq('thread_id', threadId).order('created_at').limit(300);
  if (markRead) await sb().from('chat_threads').update({ unread_by_admin: false }).eq('id', threadId);
  return data || [];
}

export async function adminSendChat(adminUser, threadId, message) {
  const text = String(message || '').trim().slice(0, 1000);
  if (!text) return { error: 'Message is empty.' };
  if (DEMO) {
    const store = getStore();
    store.chat_messages.push({ id: uid(), thread_id: threadId, sender_type: 'admin', sender_id: adminUser.id, message: text, created_at: nowISO() });
    const t = store.chat_threads.find((x) => x.id === threadId);
    if (t) { t.last_message_at = nowISO(); t.unread_by_user = true; t.unread_by_admin = false; }
    return { ok: true };
  }
  await sb().from('chat_messages').insert({ thread_id: threadId, sender_type: 'admin', sender_id: adminUser.id, message: text });
  await sb().from('chat_threads').update({ last_message_at: nowISO(), unread_by_user: true, unread_by_admin: false }).eq('id', threadId);
  return { ok: true };
}

// ---------------------------------------------------------------------------
// support tickets
// ---------------------------------------------------------------------------
export async function listUserTickets(user) {
  if (DEMO) return getStore().tickets.filter((t) => t.user_id === user.id).slice().reverse();
  const { data } = await sb().from('support_tickets').select('*').eq('user_id', user.id).order('created_at', { ascending: false });
  return data || [];
}

export async function createTicket(user, { subject, message }) {
  if (!subject?.trim() || !message?.trim()) return { error: 'Subject and message are required.' };
  if (DEMO) {
    const store = getStore();
    store.tickets.unshift({
      id: uid(), user_id: user.id, user_name: user.full_name, subject: subject.trim().slice(0, 140), status: 'open', priority: user.vip_tier_id >= 2 ? 'high' : 'normal',
      created_at: nowISO(), messages: [{ sender_type: 'user', sender_id: user.id, message: message.trim().slice(0, 2000), at: nowISO() }],
    });
    return { ok: true };
  }
  await sb().from('support_tickets').insert({
    user_id: user.id, subject: subject.trim().slice(0, 140), status: 'open', priority: user.vip_tier_id >= 2 ? 'high' : 'normal',
    messages: [{ sender_type: 'user', sender_id: user.id, message: message.trim().slice(0, 2000), at: nowISO() }],
  });
  return { ok: true };
}

export async function ticketDetail(user, id) {
  let t;
  if (DEMO) t = getStore().tickets.find((x) => x.id === id);
  else t = (await sb().from('support_tickets').select('*').eq('id', id).maybeSingle()).data;
  if (!t) return null;
  if (user.role === 'user' && t.user_id !== user.id) return null;
  return t;
}

export async function replyTicket(user, id, message) {
  const t = await ticketDetail(user, id);
  if (!t) return { error: 'Ticket not found.' };
  const entry = { sender_type: user.role === 'user' ? 'user' : 'admin', sender_id: user.id, message: String(message).trim().slice(0, 2000), at: nowISO() };
  if (!entry.message) return { error: 'Reply is empty.' };
  t.messages = [...(t.messages || []), entry];
  if (user.role === 'user' && t.status === 'closed') t.status = 'open';
  if (DEMO) return { ok: true };
  await sb().from('support_tickets').update({ messages: t.messages, status: t.status }).eq('id', id);
  return { ok: true };
}

export async function adminSetTicketStatus(id, status, adminUser) {
  let t;
  if (DEMO) t = getStore().tickets.find((x) => x.id === id);
  else t = (await sb().from('support_tickets').select('*').eq('id', id).maybeSingle()).data;
  if (!t) return { error: 'Ticket not found.' };
  t.status = status;
  if (DEMO) { audit(getStore(), adminUser.id, 'ticket_status', `ticket#${id}`, null, status); return { ok: true }; }
  await sb().from('support_tickets').update({ status }).eq('id', id);
  await writeAudit(adminUser.id, 'ticket_status', `support_tickets.id=${id}`, null, status);
  return { ok: true };
}

export async function adminListTickets() {
  if (DEMO) return getStore().tickets;
  const { data } = await sb().from('support_tickets').select('*, app_users(full_name, email)').order('created_at', { ascending: false }).limit(200);
  return (data || []).map((t) => ({ ...t, user_name: t.app_users?.full_name }));
}

// ---------------------------------------------------------------------------
// profile
// ---------------------------------------------------------------------------
export async function updateProfile(user, { full_name, currentPassword, newPassword, twoFa }) {
  if (DEMO) {
    const store = getStore();
    const u = store.users.find((x) => x.id === user.id);
    if (full_name != null) u.full_name = String(full_name).slice(0, 80);
    if (twoFa != null) u.two_fa_enabled = !!twoFa;
    if (newPassword) {
      if (u.password !== currentPassword) return { error: 'Current password is incorrect.' };
      if (String(newPassword).length < 6) return { error: 'New password must be at least 6 characters.' };
      u.password = newPassword;
    }
    return { ok: true };
  }
  if (full_name != null) await sb().from('app_users').update({ full_name: String(full_name).slice(0, 80) }).eq('id', user.id);
  if (twoFa != null) await sb().from('app_users').update({ two_fa_enabled: !!twoFa }).eq('id', user.id);
  if (newPassword) {
    const { createClient } = await import('@supabase/supabase-js');
    const sbA = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, { auth: { autoRefreshToken: false, persistSession: false } });
    const { error } = await sbA.auth.signInWithPassword({ email: user.email, password: currentPassword || '' });
    if (error) return { error: 'Current password is incorrect.' };
    const admin = sb();
    if (String(newPassword).length < 6) return { error: 'New password must be at least 6 characters.' };
    await admin.auth.admin.updateUserById(user.id, { password: newPassword });
  }
  return { ok: true };
}
