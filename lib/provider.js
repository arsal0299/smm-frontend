// Server-only provider client. THIS IS THE ONLY FILE IN THE APP THAT
// TALKS TO THE UPSTREAM PROVIDER. It must never be imported by any
// client component, and no raw provider error text may leave it —
// all errors are rewritten into generic site copy (white-label rule).

const BASE = process.env.PROVIDER_API_BASE || 'https://mrfsms.com/api/v1';
const KEY = process.env.MRF_API_KEY;

export const PROVIDER_CONFIGURED = Boolean(KEY);

// simple 60 req/min token bucket shared across the app
const bucket = { tokens: 55, last: Date.now() };
function takeToken() {
  const now = Date.now();
  bucket.tokens = Math.min(55, bucket.tokens + ((now - bucket.last) / 60000) * 60);
  bucket.last = now;
  if (bucket.tokens >= 1) {
    bucket.tokens -= 1;
    return true;
  }
  return false;
}

async function call(path, { method = 'GET', body } = {}) {
  if (!KEY) throw Object.assign(new Error('not-configured'), { code: 'NOT_CONFIGURED' });
  if (!takeToken()) throw Object.assign(new Error('busy'), { code: 'RATE_LIMIT_LOCAL' });
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: { Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
    cache: 'no-store',
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data?.error || `upstream-${res.status}`);
    err.code = res.status === 429 ? 'RATE_LIMIT' : 'UPSTREAM';
    err.upstreamStatus = res.status;
    throw err;
  }
  return data;
}

export const provider = {
  getBalance: () => call('/balance'),
  listServices: () => call('/services'),
  listServiceCountries: (serviceType) => call(`/services/${encodeURIComponent(serviceType)}/countries`),
  createOrder: ({ service, countryId, tierNumber }) =>
    call('/orders', { method: 'POST', body: { service, countryId, tierNumber } }), // tierNumber ALWAYS sent explicitly
  getOrder: (providerOrderId) => call(`/orders/${encodeURIComponent(providerOrderId)}`),
  cancelOrder: (providerOrderId) => call(`/orders/${encodeURIComponent(providerOrderId)}/cancel`, { method: 'POST' }),
};

// Rewrite any provider failure into generic, on-brand user copy.
// The raw upstream message is logged server-side only.
export function userFacingError(err) {
  const log = `[provider] ${err?.code || 'ERR'}: ${err?.message || 'unknown'}`;
  console.error(log);
  switch (err?.code) {
    case 'NOT_CONFIGURED':
      return 'Purchases are temporarily unavailable. Please try again shortly.';
    case 'RATE_LIMIT':
    case 'RATE_LIMIT_LOCAL':
      return 'We are receiving very high demand right now. Please retry in a few seconds.';
    case 'INSUFFICIENT_FUNDS':
      return 'Your wallet balance is too low for this purchase. Please top up first.';
    case 'OUT_OF_STOCK':
      return 'That number pool is temporarily out of stock. Try another tier or country.';
    default:
      return 'Could not complete your purchase just now. No money was deducted — please try again.';
  }
}
