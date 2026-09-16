'use client';

// The signature visual element: wallet balance rendered as a radial vault dial.
export default function VaultDial({ balance, fraction = 0.72, size = 210, caption = 'Wallet Balance' }) {
  const r = 88;
  const circ = 2 * Math.PI * r;
  const pct = Math.max(0.04, Math.min(1, Number(fraction) || 0));
  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox="0 0 200 200" className="-rotate-90">
        <defs>
          <linearGradient id="dialGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#E3C566" />
            <stop offset="100%" stopColor="#C9A227" />
          </linearGradient>
        </defs>
        <circle cx="100" cy="100" r={r} fill="none" stroke="var(--c-line)" strokeWidth="10" />
        <circle cx="100" cy="100" r={r} fill="none" stroke="var(--c-surface-2)" strokeWidth="6" />
        <circle
          cx="100" cy="100" r={r} fill="none" stroke="url(#dialGrad)" strokeWidth="10" strokeLinecap="round"
          strokeDasharray={`${circ * pct} ${circ}`}
          style={{ transition: 'stroke-dasharray 1s cubic-bezier(.22,.9,.28,1)', filter: 'drop-shadow(0 0 8px rgba(201,162,39,.45))' }}
        />
        {/* tick marks — vault door feel */}
        {Array.from({ length: 24 }).map((_, i) => {
          const a = (i / 24) * Math.PI * 2;
          const x1 = 100 + Math.cos(a) * 72, y1 = 100 + Math.sin(a) * 72;
          const x2 = 100 + Math.cos(a) * 76, y2 = 100 + Math.sin(a) * 76;
          return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke="var(--c-line)" strokeWidth="2" />;
        })}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--c-dim)]">{caption}</span>
        <span className="font-display mt-1 text-[26px] font-bold leading-none text-[var(--c-ink)]" style={{ textShadow: '0 2px 18px rgba(201,162,39,.25)' }}>
          Rs {Number(balance || 0).toLocaleString('en-PK')}
        </span>
      </div>
    </div>
  );
}
