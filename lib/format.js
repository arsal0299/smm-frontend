// Pure helpers usable on client + server.
export const uid = () =>
  (globalThis.crypto?.randomUUID ? globalThis.crypto.randomUUID() : 'id-' + Math.random().toString(36).slice(2) + Date.now().toString(36));

export const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

export const nowISO = () => new Date().toISOString();

export function fmtPKR(n) {
  const v = Number(n || 0);
  return 'Rs ' + v.toLocaleString('en-PK', { maximumFractionDigits: v % 1 === 0 ? 0 : 2 });
}

export function fmtDate(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function fmtDateTime(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  return d.toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
}

export function timeAgo(iso) {
  if (!iso) return '';
  const s = Math.max(1, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 60) return `${s}s ago`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

export function maskPhone(p) {
  if (!p) return '';
  const s = String(p);
  if (s.length < 6) return s;
  return s.slice(0, s.length - 6).replace(/[0-9a-zA-Z]/g, '•') + s.slice(-6);
}

export const STATUS_META = {
  pending: { label: 'Waiting', tone: 'brass' },
  active: { label: 'Active', tone: 'emerald' },
  completed: { label: 'Completed', tone: 'emerald' },
  expired: { label: 'Expired · Refunded', tone: 'dim' },
  cancelled: { label: 'Cancelled · Refunded', tone: 'dim' },
};
