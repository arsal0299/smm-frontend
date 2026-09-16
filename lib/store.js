// ============================================================================
// DEMO MODE STORE — in-memory simulated backend.
// Active ONLY when Supabase env vars are missing (preview/sandbox builds).
// When real env vars exist, lib/db.js routes everything to Supabase and this
// file is never used. The simulation mirrors the production data flow:
// order created -> pending -> (otp arrives -> completed | timeout -> expired
// + auto-refund), plus live chat, tickets, topups, health heartbeats.
// ============================================================================
import { uid, round2, nowISO } from './format';

const g = globalThis;

const SERVICES = [
  ['whatsapp', 'WhatsApp', 'green'],
  ['telegram', 'Telegram', 'sky'],
  ['facebook', 'Facebook', 'blue'],
  ['instagram', 'Instagram', 'pink'],
  ['tiktok', 'TikTok', 'slate'],
  ['google', 'Google', 'amber'],
  ['twitter', 'Twitter / X', 'zinc'],
  ['openai', 'OpenAI', 'teal'],
].map(([type, name], i) => ({
  id: i + 1,
  service_type: type,
  service_name: `${name} Number`,
  icon_url: null,
  enabled_on_site: true,
  default_margin_percent: null,
  updated_at: nowISO(),
}));

const COUNTRIES = [
  ['Pakistan', '+92', '🇵🇰', 66, 0.55],
  ['United States', '+1', '🇺🇸', 187, 1.9],
  ['United Kingdom', '+44', '🇬🇧', 16, 1.6],
  ['Indonesia', '+62', '🇮🇩', 6, 0.7],
  ['India', '+91', '🇮🇳', 22, 0.8],
  ['Russia', '+7', '🇷🇺', 0, 1.1],
  ['Brazil', '+55', '🇧🇷', 73, 1.3],
  ['Philippines', '+63', '🇵🇭', 4, 0.9],
].map(([name, code, flag, mrfId, mult], i) => ({
  id: i + 1,
  mrf_country_id: mrfId,
  name,
  code,
  flag_emoji: flag,
  default_margin_percent: null,
  _mult: mult,
}));

const SERVICE_MULT = { whatsapp: 1.35, telegram: 1, facebook: 1.05, instagram: 1.15, tiktok: 1.1, google: 1.6, twitter: 1.2, openai: 2.1 };

function buildTiers() {
  const rows = [];
  let id = 1;
  for (const s of SERVICES) {
    for (const c of COUNTRIES) {
      const base = round2(18 * c._mult * (SERVICE_MULT[s.service_type] || 1));
      const tiers = [
        [1, 'Bronze', base],
        [2, 'Silver', round2(base * 1.7)],
        [3, 'Gold', round2(base * 2.9)],
      ];
      for (const [tierNumber, rank, price] of tiers) {
        rows.push({
          id: id++,
          service_id: s.id,
          country_id: c.id,
          tier_number: tierNumber,
          tier_rank: rank,
          mrf_base_price: price,
          margin_override_percent: null,
          is_active: true,
          last_synced_at: nowISO(),
        });
      }
    }
  }
  return rows;
}

function buildStore() {
  const store = {
    users: [],
    services: SERVICES,
    countries: COUNTRIES.map(({ _mult, ...c }) => c),
    tiers: buildTiers(),
    orders: [],
    wallet_transactions: [],
    settings: {
      id: 1,
      global_margin_percent: 25,
      maintenance_mode: false,
      maintenance_message: 'We are upgrading the vault. Back within the hour.',
      site_name: 'Vaultline',
      seo_title: 'Vaultline — Virtual Numbers & Instant OTPs',
      seo_meta_description:
        'Buy virtual numbers and receive OTP codes instantly for WhatsApp, Telegram, Instagram and more. Automatic refund if no OTP. A project by arslan0299.',
      seo_keywords: 'virtual numbers, otp, whatsapp otp, vaultline, arslan0299',
      loading_style: 'ring',
      loading_gif_url: '',
      support_whatsapp_number: '923001234567',
      otp_wait_timeout_seconds: 300,
      cancel_lock_seconds: 17,
      referral_commission_percent: 10,
      referral_min_payout: 500,
      updated_at: nowISO(),
      updated_by: null,
    },
    vip_tiers: [
      { id: 1, tier_name: 'Bronze', min_total_spend: 0, margin_discount_percent: 0, cashback_percent: 1, priority_support: false, updated_at: nowISO() },
      { id: 2, tier_name: 'Silver', min_total_spend: 5000, margin_discount_percent: 5, cashback_percent: 2.5, priority_support: true, updated_at: nowISO() },
      { id: 3, tier_name: 'Gold', min_total_spend: 20000, margin_discount_percent: 10, cashback_percent: 5, priority_support: true, updated_at: nowISO() },
    ],
    testimonials: [],
    referrals: [],
    topups: [],
    tickets: [],
    chat_threads: [],
    chat_messages: [],
    notifications: [],
    announcements: [],
    admin_audit_log: [],
    system_health_logs: [],
    provider_balance: 24850,
  };

  // ---- users -------------------------------------------------------------
  const mkUser = (email, password, full_name, role, balance, createdDaysAgo) => {
    const u = {
      id: uid(),
      email,
      password,
      full_name,
      wallet_balance: balance,
      role,
      status: 'active',
      referral_code: 'VLT-' + Math.random().toString(36).slice(2, 8).toUpperCase(),
      referred_by: null,
      total_spend: 0,
      vip_tier_id: 1,
      two_fa_enabled: false,
      last_seen: nowISO(),
      created_at: new Date(Date.now() - createdDaysAgo * 86400000).toISOString(),
    };
    store.users.push(u);
    return u;
  };

  const admin = mkUser('admin@vaultline.app', 'admin123', 'Vault Master', 'superadmin', 0, 220);
  const demo = mkUser('demo@vaultline.app', 'demo123', 'Demo User', 'user', 2450, 90);
  const ali = mkUser('ali.khan@example.com', 'test1234', 'Ali Khan', 'user', 310, 60);
  const sara = mkUser('sara.m@example.com', 'test1234', 'Sara Malik', 'user', 1250, 45);
  demo.total_spend = 6200; demo.vip_tier_id = 2; // Silver VIP demo
  mkUser('hamza.r@example.com', 'test1234', 'Hamza Raza', 'user', 80, 12);
  mkUser('ayesha.k@example.com', 'test1234', 'Ayesha K.', 'user', 540, 8);

  // ---- referrals ----------------------------------------------------------
  store.referrals.push({ id: uid(), referrer_id: demo.id, referred_id: ali.id, bonus_amount: 100, status: 'credited', created_at: new Date(Date.now() - 40 * 86400000).toISOString() });
  store.referrals.push({ id: uid(), referrer_id: demo.id, referred_id: sara.id, bonus_amount: 100, status: 'pending', created_at: new Date(Date.now() - 10 * 86400000).toISOString() });

  // ---- testimonials -------------------------------------------------------
  store.testimonials.push(
    { id: uid(), user_id: ali.id, user_name: 'Ali Khan', rating: 5, comment: 'OTP aya 20 second mein. Refund ka system bhi sach mein automatic hai.', approved: true, featured: true, created_at: new Date(Date.now() - 30 * 86400000).toISOString() },
    { id: uid(), user_id: sara.id, user_name: 'Sara Malik', rating: 5, comment: 'Best rates for WhatsApp numbers, and the live countdown is very satisfying.', approved: true, featured: true, created_at: new Date(Date.now() - 18 * 86400000).toISOString() },
    { id: uid(), user_id: store.users[4].id, user_name: 'Hamza Raza', rating: 4, comment: 'Silver tier prices are noticeably cheaper after a week of buying.', approved: true, featured: false, created_at: new Date(Date.now() - 6 * 86400000).toISOString() },
    { id: uid(), user_id: store.users[5].id, user_name: 'Ayesha K.', rating: 5, comment: 'This review is waiting for admin approval.', approved: false, featured: false, created_at: new Date(Date.now() - 2 * 86400000).toISOString() },
  );

  // ---- chat threads -------------------------------------------------------
  const t1 = { id: uid(), user_id: ali.id, status: 'open', last_message_at: new Date(Date.now() - 26 * 3600000).toISOString(), unread_by_admin: false, unread_by_user: false };
  store.chat_threads.push(t1);
  store.chat_messages.push(
    { id: uid(), thread_id: t1.id, sender_type: 'user', sender_id: ali.id, message: 'Salam, Gold tier kab available hoga Pakistan numbers ke liye?', created_at: new Date(Date.now() - 27 * 3600000).toISOString() },
    { id: uid(), thread_id: t1.id, sender_type: 'admin', sender_id: admin.id, message: 'Walikum salam! Stock refresh ho raha hai, aaj raat tak aa jayega inshaAllah.', created_at: new Date(Date.now() - 26 * 3600000).toISOString() },
  );

  // ---- tickets ------------------------------------------------------------
  store.tickets.push({
    id: uid(), user_id: sara.id, user_name: 'Sara Malik', subject: 'Topup not credited', status: 'open', priority: 'normal',
    created_at: new Date(Date.now() - 5 * 3600000).toISOString(),
    messages: [
      { sender_type: 'user', sender_id: sara.id, message: 'EasyPaisa se 1000 bheje the 2 ghante pehle, abhi tak wallet mein nahi aye.', at: new Date(Date.now() - 5 * 3600000).toISOString() },
    ],
  });

  // ---- topups -------------------------------------------------------------
  store.topups.push({ id: uid(), user_id: sara.id, user_name: 'Sara Malik', amount: 1000, method: 'easypaisa', reference: 'EP-8837211', status: 'pending', created_at: new Date(Date.now() - 5 * 3600000).toISOString() });
  store.topups.push({ id: uid(), user_id: ali.id, user_name: 'Ali Khan', amount: 2500, method: 'bank', reference: 'HBL-99120', status: 'approved', created_at: new Date(Date.now() - 40 * 3600000).toISOString() });

  // ---- historical orders for the demo user --------------------------------
  const wa = store.services[0], tg = store.services[1];
  const pk = store.countries[0], us = store.countries[1];
  const tierOf = (sid, cid, tnum) => store.tiers.find((t) => t.service_id === sid && t.country_id === cid && t.tier_number === tnum);
  const seedOrder = (service, country, tnum, status, daysAgo, otp) => {
    const tier = tierOf(service.id, country.id, tnum);
    const price = round2(tier.mrf_base_price * 1.225);
    const o = {
      id: uid(),
      provider_order_id: 'API-' + Math.random().toString(36).slice(2, 10).toUpperCase(),
      user_id: demo.id,
      service_id: service.id, country_id: country.id, tier_number: tnum, tier_rank: tier.tier_rank,
      phone_number: country.code + ' ' + Math.floor(3000000000 + Math.random() * 999999999),
      cost_price: tier.mrf_base_price, sold_price: price,
      status, otp_code: otp || null,
      cancel_locked_until: new Date(Date.now() - daysAgo * 86400000 + 17000).toISOString(),
      expires_at: new Date(Date.now() - daysAgo * 86400000 + 300000).toISOString(),
      created_at: new Date(Date.now() - daysAgo * 86400000).toISOString(),
      completed_at: status === 'completed' ? new Date(Date.now() - daysAgo * 86400000 + 45000).toISOString() : null,
      refunded: status === 'expired' || status === 'cancelled',
    };
    store.orders.push(o);
    store.wallet_transactions.push({
      id: uid(), user_id: demo.id, order_id: o.id,
      type: status === 'expired' || status === 'cancelled' ? 'refund' : 'purchase',
      amount: status === 'expired' || status === 'cancelled' ? price : -price,
      balance_after: 0, created_at: o.created_at,
    });
    return o;
  };
  seedOrder(wa, pk, 2, 'completed', 6, '418392');
  seedOrder(tg, us, 1, 'completed', 4, '77120');
  seedOrder(wa, us, 3, 'completed', 2, '902144');
  seedOrder(tg, pk, 1, 'expired', 1, null);

  store.notifications.push(
    { id: uid(), user_id: demo.id, title: 'Welcome back to the vault', body: 'Your Silver VIP tier is active — enjoy 5% off every order.', read: false, created_at: new Date(Date.now() - 3600000).toISOString() },
  );

  seedHealth(store);
  startHealthTicker(store);
  return store;
}

function seedHealth(store) {
  const now = Date.now();
  const types = ['mrf_api', 'supabase_db', 'heroku_worker', 'stuck_orders', 'vercel_functions'];
  for (const t of types) {
    store.system_health_logs.push({
      id: uid(), check_type: t, status: 'ok',
      message: t === 'mrf_api' ? 'API reachable · balance Rs 24,850' : t === 'heroku_worker' ? 'Heartbeat current' : 'All checks passing',
      checked_at: new Date(now - 30000).toISOString(),
    });
  }
}

function startHealthTicker(store) {
  if (g.__vaultHealthTimer) clearInterval(g.__vaultHealthTimer);
  g.__vaultHealthTimer = setInterval(() => {
    try {
      const stuck = store.orders.filter((o) => o.status === 'pending' && new Date(o.expires_at) < new Date()).length;
      const rows = [
        ['mrf_api', store.provider_balance > 1000 ? 'ok' : 'critical', `API reachable · balance Rs ${store.provider_balance.toLocaleString()}`],
        ['supabase_db', 'ok', 'Read/write round-trip OK'],
        ['heroku_worker', 'ok', `Heartbeat current (${new Date().toLocaleTimeString('en-GB')})`],
        ['stuck_orders', stuck > 0 ? 'critical' : 'ok', stuck > 0 ? `${stuck} order(s) stuck past expiry` : 'No stuck orders'],
        ['vercel_functions', 'ok', 'Edge functions responding'],
      ];
      for (const [check_type, status, message] of rows) {
        store.system_health_logs.push({ id: uid(), check_type, status, message, checked_at: new Date().toISOString() });
      }
      // keep only recent logs
      if (store.system_health_logs.length > 400) store.system_health_logs = store.system_health_logs.slice(-200);
    } catch (e) { /* noop */ }
  }, 60000);
}

// ---------------------------------------------------------------------------
// ORDER LIFECYCLE SIMULATION (demo-mode stand-in for the Heroku worker)
// ---------------------------------------------------------------------------
const AUTO_REPLY = [
  'Thank you for reaching out! Team checked kar rahe hain, ek minute.',
  'Got it — main aapko turant update karta hoon.',
  'Noted! Agar OTP related masla hai to order ID share kar dein.',
  'On it! Aapka issue priority queue mein hai.',
];

export function simulateOrderLifecycle(store, order) {
  const succeeds = Math.random() > 0.14;
  const finish = () => {
    const o = store.orders.find((x) => x.id === order.id);
    if (!o || !['pending', 'active'].includes(o.status)) return;
    o.otp_code = String(Math.floor(100000 + Math.random() * 900000));
    o.status = 'completed';
    o.completed_at = nowISO();
    // VIP cashback + spend tracking (mirrors worker behaviour in production)
    const u = store.users.find((x) => x.id === o.user_id);
    if (u) {
      u.total_spend = round2(Number(u.total_spend || 0) + Number(o.sold_price));
      const vip = store.vip_tiers.find((t) => t.id === u.vip_tier_id);
      const cb = round2((Number(o.sold_price) * Number(vip?.cashback_percent || 0)) / 100);
      if (cb > 0) {
        u.wallet_balance = round2(Number(u.wallet_balance) + cb);
        store.wallet_transactions.unshift({ id: uid(), user_id: u.id, order_id: o.id, type: 'cashback', amount: cb, balance_after: u.wallet_balance, created_at: nowISO() });
      }
      recalcVip(store, u.id);
    }
    notify(store, o.user_id, 'OTP received', `Your ${o.tier_rank} ${o.service_name || 'number'} is ready — code ${o.otp_code}`);
  };
  const t1 = setTimeout(() => {
    const o = store.orders.find((x) => x.id === order.id);
    if (!o || o.status !== 'pending') return;
    o.status = 'active'; // SMS on its way
    if (succeeds) setTimeout(finish, 11000 + Math.random() * 20000); // OTP at ~20–40s
  }, 9000);
  // ~14% of simulated orders never receive an SMS — auto-expire + refund
  if (!succeeds) {
    setTimeout(() => {
      const o = store.orders.find((x) => x.id === order.id);
      if (!o || !['pending', 'active'].includes(o.status)) return;
      o.status = 'expired';
      o.refunded = true;
      const u = store.users.find((x) => x.id === o.user_id);
      if (u) {
        u.wallet_balance = round2(Number(u.wallet_balance) + Number(o.sold_price));
        store.wallet_transactions.unshift({ id: uid(), user_id: u.id, order_id: o.id, type: 'refund', amount: Number(o.sold_price), balance_after: u.wallet_balance, created_at: nowISO() });
      }
      notify(store, o.user_id, 'No code received — auto refund', `${o.tier_rank} order expired and Rs ${o.sold_price} was returned to your wallet automatically.`);
    }, 45000 + Math.random() * 20000);
  }
  if (g.__vaultTimers) g.__vaultTimers.push(t1);
}

// safety sweep for demo mode: expire any pending order past its expiry
// (covers dev-server reloads where sim timers were lost)
export function sweepExpired(store) {
  const now = Date.now();
  for (const o of store.orders) {
    if (o.status === 'pending' && new Date(o.expires_at).getTime() < now) {
      o.status = 'expired';
      o.refunded = true;
      const u = store.users.find((x) => x.id === o.user_id);
      if (u) {
        u.wallet_balance = round2(Number(u.wallet_balance) + Number(o.sold_price));
        store.wallet_transactions.unshift({ id: uid(), user_id: u.id, order_id: o.id, type: 'refund', amount: Number(o.sold_price), balance_after: u.wallet_balance, created_at: nowISO() });
      }
    }
  }
}

export function getStore() {
  if (!g.__vaultStore) {
    g.__vaultStore = buildStore();
    g.__vaultTimers = [];
  }
  sweepExpired(g.__vaultStore);
  return g.__vaultStore;
}

export function simulateChatReply(store, threadId) {
  const t = setTimeout(() => {
    const th = store.chat_threads.find((x) => x.id === threadId);
    if (!th || th.status === 'closed') return;
    const admin = store.users.find((u) => u.role !== 'user');
    store.chat_messages.push({
      id: uid(), thread_id: threadId, sender_type: 'admin', sender_id: admin?.id || 'system',
      message: AUTO_REPLY[Math.floor(Math.random() * AUTO_REPLY.length)],
      created_at: nowISO(),
    });
    th.last_message_at = nowISO();
    th.unread_by_user = true;
  }, 3500 + Math.random() * 4000);
  if (g.__vaultTimers) g.__vaultTimers.push(t);
}

export function notify(store, userId, title, body) {
  store.notifications.unshift({ id: uid(), user_id: userId, title, body, read: false, created_at: nowISO() });
  if (store.notifications.length > 200) store.notifications.length = 200;
}

export function recalcVip(store, userId) {
  const u = store.users.find((x) => x.id === userId);
  if (!u) return;
  const eligible = store.vip_tiers
    .filter((t) => Number(u.total_spend) >= Number(t.min_total_spend))
    .sort((a, b) => b.min_total_spend - a.min_total_spend)[0];
  if (eligible && eligible.id !== u.vip_tier_id) {
    u.vip_tier_id = eligible.id;
    notify(store, userId, 'VIP tier upgraded', `You are now ${eligible.tier_name} VIP — bigger discounts unlocked.`);
  }
}

export function audit(store, adminId, action, target, oldValue, newValue) {
  store.admin_audit_log.unshift({
    id: uid(), admin_id: adminId, action, target: target || null,
    old_value: oldValue ?? null, new_value: newValue ?? null, created_at: nowISO(),
  });
}
