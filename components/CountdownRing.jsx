'use client';

// Live circular countdown ring for the OTP-waiting screen — the ring visibly
// empties in real time and shifts colour as expiry approaches.
export default function CountdownRing({ remainingMs, totalMs, size = 190, children }) {
  const r = 84;
  const circ = 2 * Math.PI * r;
  const frac = totalMs > 0 ? Math.max(0, Math.min(1, remainingMs / totalMs)) : 0;
  const secs = Math.ceil(remainingMs / 1000);
  const mm = String(Math.floor(secs / 60)).padStart(2, '0');
  const ss = String(secs % 60).padStart(2, '0');
  const color = frac > 0.5 ? '#2F6F62' : frac > 0.22 ? '#C9A227' : '#B23B3B';

  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox="0 0 200 200" className="-rotate-90">
        <circle cx="100" cy="100" r={r} fill="none" stroke="var(--c-line)" strokeWidth="11" />
        <circle
          cx="100" cy="100" r={r} fill="none"
          stroke={color} strokeWidth="11" strokeLinecap="round"
          strokeDasharray={`${circ * frac} ${circ}`}
          style={{ transition: 'stroke-dasharray .3s linear, stroke .6s ease', filter: `drop-shadow(0 0 10px ${color}66)` }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-0.5">
        {children || (
          <>
            <span className="font-display text-[30px] font-bold tabular-nums leading-none">{mm}:{ss}</span>
            <span className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[var(--c-dim)]">remaining</span>
          </>
        )}
      </div>
    </div>
  );
}
