'use client';

// Vault design-system primitives — keep every screen on this visual language.
import { useEffect } from 'react';

export function Card({ children, className = '', glow = false, ...rest }) {
  return (
    <div className={`vault-card ${glow ? 'brass-border-glow' : ''} ${className}`} {...rest}>
      {children}
    </div>
  );
}

export function Badge({ tone = 'dim', children }) {
  const tones = {
    brass: 'text-amber-300 border-amber-500/40 bg-amber-500/10',
    emerald: 'text-emerald-300 border-emerald-500/40 bg-emerald-500/10',
    rust: 'text-red-300 border-red-500/40 bg-red-500/10',
    dim: 'text-[var(--c-dim)] border-[var(--c-line)] bg-white/[0.03]',
    sky: 'text-sky-300 border-sky-500/40 bg-sky-500/10',
  };
  return <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-wide ${tones[tone] || tones.dim}`}>{children}</span>;
}

export function Field({ label, hint, children }) {
  return (
    <label className="block">
      {label && <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-[var(--c-dim)]">{label}</span>}
      {children}
      {hint && <span className="mt-1 block text-xs text-[var(--c-dim)]">{hint}</span>}
    </label>
  );
}

export function Toggle({ checked, onChange, label }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="focus-ring inline-flex items-center gap-2.5"
    >
      <span className={`relative h-6 w-11 rounded-full border transition-colors ${checked ? 'border-brass/60 bg-brass/30' : 'border-[var(--c-line)] bg-white/5'}`}>
        <span className={`absolute top-0.5 h-4.5 w-4.5 h-[18px] w-[18px] rounded-full transition-all ${checked ? 'left-[22px] bg-brass' : 'left-0.5 bg-[var(--c-dim)]'}`} />
      </span>
      {label && <span className="text-sm">{label}</span>}
    </button>
  );
}

export function Modal({ open, onClose, title, children, wide = false }) {
  useEffect(() => {
    const h = (e) => e.key === 'Escape' && onClose?.();
    if (open) window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />
      <div className={`vault-card relative z-10 w-full ${wide ? 'max-w-2xl' : 'max-w-md'} animate-riseIn p-6 shadow-lift`}>
        <div className="mb-4 flex items-center justify-between">
          <h3 className="font-display text-lg font-semibold">{title}</h3>
          <button onClick={onClose} className="focus-ring rounded-lg px-2 py-1 text-[var(--c-dim)] hover:text-[var(--c-ink)]" aria-label="Close">✕</button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function Tabs({ tabs, active, onChange }) {
  return (
    <div className="flex flex-wrap gap-1.5 rounded-2xl border border-[var(--c-line)] bg-[var(--c-surface)] p-1.5">
      {tabs.map((t) => (
        <button
          key={t.id}
          onClick={() => onChange(t.id)}
          className={`focus-ring rounded-xl px-3.5 py-2 text-sm font-semibold transition-all ${active === t.id ? 'bg-brass/15 text-brass shadow-[inset_0_0_0_1px_rgba(201,162,39,0.4)]' : 'text-[var(--c-dim)] hover:text-[var(--c-ink)]'}`}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}

export function EmptyState({ icon = '◇', title, body, action }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-[var(--c-line)] px-6 py-14 text-center">
      <div className="font-display text-3xl text-brass/70">{icon}</div>
      <div className="font-display text-lg font-semibold">{title}</div>
      {body && <p className="max-w-sm text-sm text-[var(--c-dim)]">{body}</p>}
      {action}
    </div>
  );
}

export function StatCard({ label, value, sub, accent = false, className = '' }) {
  return (
    <div className={`vault-card p-5 ${accent ? 'brass-border-glow' : ''} ${className}`}>
      <div className="text-xs font-semibold uppercase tracking-wider text-[var(--c-dim)]">{label}</div>
      <div className={`font-display mt-1.5 text-2xl font-bold ${accent ? 'text-brass' : ''}`}>{value}</div>
      {sub && <div className="mt-1 text-xs text-[var(--c-dim)]">{sub}</div>}
    </div>
  );
}

export function RefundBadge() {
  return (
    <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/[0.07] px-3.5 py-2.5 text-sm text-emerald-300">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M12 3l7 4v5c0 4.5-3 8-7 9-4-1-7-4.5-7-9V7l7-4z" /><path d="M9 12l2 2 4-4" />
      </svg>
      No OTP? Automatic refund guaranteed.
    </div>
  );
}

export function Toast({ toast }) {
  if (!toast) return null;
  return (
    <div className={`fixed bottom-6 left-1/2 z-[100] -translate-x-1/2 animate-riseIn rounded-xl border px-4 py-3 text-sm font-medium shadow-lift ${toast.type === 'error' ? 'border-red-500/40 bg-[#2a1414] text-red-200' : 'border-emerald-500/40 bg-[#12241f] text-emerald-200'}`}>
      {toast.msg}
    </div>
  );
}
