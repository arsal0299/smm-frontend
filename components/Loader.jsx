'use client';
import { useLive } from '@/lib/client';

// Site-wide loading animation system.
// Presets match the Vault palette; admins can replace them with a custom GIF
// (Admin → Appearance → platform_settings.loading_style / loading_gif_url).
export default function Loader({ style, gifUrl, size = 46, label }) {
  const { data } = useLive('/api/bootstrap-lite', 60000);
  const s = style || data?.loading_style || 'ring';
  const gif = gifUrl || data?.loading_gif_url || '';

  if (s === 'custom-gif' && gif) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={gif} alt="Loading" width={size} height={size} className="mx-auto rounded-full object-contain" />;
  }
  if (s === 'dots') return <Dots size={size} label={label} />;
  if (s === 'pulse-orb') return <Orb size={size} label={label} />;
  return <Ring size={size} label={label} />;
}

function Ring({ size, label }) {
  return (
    <div className="flex flex-col items-center gap-3" role="status" aria-label="Loading">
      <svg width={size} height={size} viewBox="0 0 50 50" className="animate-spinSlow">
        <circle cx="25" cy="25" r="20" fill="none" stroke="var(--c-line)" strokeWidth="5" />
        <circle cx="25" cy="25" r="20" fill="none" stroke="var(--brass)" strokeWidth="5" strokeLinecap="round" strokeDasharray="70 155" />
      </svg>
      {label && <span className="text-xs font-medium text-[var(--c-dim)]">{label}</span>}
    </div>
  );
}

function Dots({ size, label }) {
  return (
    <div className="flex flex-col items-center gap-3" role="status" aria-label="Loading">
      <div className="flex items-end gap-1.5" style={{ height: size / 2 }}>
        {[0, 1, 2].map((i) => (
          <span key={i} className="w-2.5 rounded-full bg-brass animate-pulseSoft" style={{ height: size / 2, animationDelay: `${i * 0.22}s` }} />
        ))}
      </div>
      {label && <span className="text-xs font-medium text-[var(--c-dim)]">{label}</span>}
    </div>
  );
}

function Orb({ size, label }) {
  return (
    <div className="flex flex-col items-center gap-3" role="status" aria-label="Loading">
      <div className="animate-orb rounded-full" style={{
        width: size, height: size,
        background: 'radial-gradient(circle at 35% 30%, #e8cf7a 0%, var(--brass) 45%, #6e5a10 100%)',
        boxShadow: '0 0 34px 6px rgba(201,162,39,0.4)',
      }} />
      {label && <span className="text-xs font-medium text-[var(--c-dim)]">{label}</span>}
    </div>
  );
}
