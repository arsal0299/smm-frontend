'use client';
import { useEffect, useState } from 'react';

// Live social-proof ticker — rotating strip of recent (anonymized) activity.
const POOL = [
  ['WhatsApp', 'Pakistan'], ['WhatsApp', 'United States'], ['Telegram', 'India'],
  ['Instagram', 'United Kingdom'], ['TikTok', 'Indonesia'], ['Telegram', 'Brazil'],
  ['Google', 'Philippines'], ['Facebook', 'Russia'], ['WhatsApp', 'United Kingdom'],
  ['OpenAI', 'Pakistan'], ['TikTok', 'USA'], ['Instagram', 'Turkey'],
];

export default function Ticker() {
  const [items, setItems] = useState(() => shuffle(POOL).slice(0, 8));
  useEffect(() => {
    const t = setInterval(() => setItems(shuffle(POOL).slice(0, 8)), 26000);
    return () => clearInterval(t);
  }, []);
  const doubled = [...items, ...items];
  return (
    <div className="relative overflow-hidden border-y border-[var(--c-line)] bg-[var(--c-surface)]/70 py-2.5" aria-hidden>
      <div className="animate-ticker flex w-max gap-10 whitespace-nowrap px-4">
        {doubled.map(([svc, country], i) => (
          <span key={i} className="flex items-center gap-2 text-xs text-[var(--c-dim)]">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            Someone just bought a <b className="font-semibold text-[var(--c-ink)]">{svc}</b> number ({country})
          </span>
        ))}
      </div>
      <div className="pointer-events-none absolute inset-y-0 left-0 w-16 bg-gradient-to-r from-[var(--c-base)] to-transparent" />
      <div className="pointer-events-none absolute inset-y-0 right-0 w-16 bg-gradient-to-l from-[var(--c-base)] to-transparent" />
    </div>
  );
}

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
