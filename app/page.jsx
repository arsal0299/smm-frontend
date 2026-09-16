import Link from 'next/link';
import { getSettings, publicSettings, getCatalogForUser, publicTestimonials, activeAnnouncement } from '@/lib/db';
import { SUPABASE_CONFIGURED } from '@/lib/supabase-server';
import Ticker from '@/components/Ticker';
import { VaultMark } from '@/components/AppShell';

export const dynamic = 'force-dynamic';

export default async function LandingPage() {
  const [settings, catalog, testimonials, announcement] = await Promise.all([
    getSettings().catch(() => ({})),
    getCatalogForUser(null).catch(() => ({ services: [] })),
    publicTestimonials().catch(() => []),
    activeAnnouncement().catch(() => null),
  ]);
  const siteName = settings?.site_name || 'Vaultline';

  if (settings?.maintenance_mode) return <Maintenance message={settings.maintenance_message} siteName={siteName} />;

  // cheapest tier price per service for the preview cards
  const services = (catalog?.services || []).slice(0, 8).map((s) => {
    let min = Infinity;
    for (const c of s.countries) for (const t of c.tiers) min = Math.min(min, t.price);
    return { ...s, from: min === Infinity ? null : min };
  });

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: siteName,
    url: process.env.NEXT_PUBLIC_SITE_URL || 'https://vaultline.vercel.app',
    description: settings?.seo_meta_description || `${siteName} — instant virtual numbers & OTPs`,
    founder: { '@type': 'Person', name: 'arslan0299', url: 'https://arslan0299.vercel.app' },
  };

  return (
    <div className="min-h-screen">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      {announcement && (
        <div className="border-b border-brass/25 bg-brass/[0.08] px-5 py-2 text-center text-sm text-brass">📣 {announcement.message}</div>
      )}

      {/* nav */}
      <header className="mx-auto flex max-w-6xl items-center gap-4 px-5 py-5">
        <Link href="/" className="focus-ring flex items-center gap-2.5">
          <VaultMark />
          <span className="font-display text-2xl font-bold">{siteName}</span>
        </Link>
        <nav className="ml-auto flex items-center gap-2 sm:gap-3">
          <a href="#pricing" className="focus-ring hidden rounded-lg px-3 py-2 text-sm font-semibold text-[var(--c-dim)] hover:text-[var(--c-ink)] sm:block">Pricing</a>
          <a href="#reviews" className="focus-ring hidden rounded-lg px-3 py-2 text-sm font-semibold text-[var(--c-dim)] hover:text-[var(--c-ink)] sm:block">Reviews</a>
          <Link href="/login" className="btn btn-ghost">Sign in</Link>
          <Link href="/register" className="btn btn-brass">Open vault</Link>
        </nav>
      </header>

      {/* hero */}
      <section className="relative overflow-hidden">
        <div className="pointer-events-none absolute -top-40 left-1/2 h-[520px] w-[820px] -translate-x-1/2 rounded-full bg-brass/[0.07] blur-3xl" />
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 pb-16 pt-10 lg:grid-cols-[1.1fr_.9fr] lg:pt-16">
          <div className="animate-riseIn">
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/[0.08] px-3.5 py-1.5 text-xs font-semibold text-emerald-300">
              <span className="relative flex h-2 w-2"><span className="absolute h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" /><span className="h-2 w-2 rounded-full bg-emerald-400" /></span>
              Numbers live right now · delivery in seconds
            </div>
            <h1 className="font-display text-[42px] font-black leading-[1.05] tracking-tight sm:text-[56px]">
              Your vault of<br />
              <span className="bg-gradient-to-r from-brass-soft via-brass to-brass-deep bg-clip-text text-transparent">instant numbers</span><br />
              &amp; OTP codes.
            </h1>
            <p className="mt-5 max-w-lg text-[15px] leading-relaxed text-[var(--c-dim)]">
              Buy a private number for WhatsApp, Telegram, Instagram and 25+ more services.
              Pick your tier, get the code live on-screen — and if it never arrives, your wallet
              refunds itself. No support ticket needed.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link href="/register" className="btn btn-brass !px-6 !py-3 !text-[15px]">Buy your first number</Link>
              <Link href="/login" className="btn btn-ghost !px-6 !py-3 !text-[15px]">I already have an account</Link>
            </div>
            <div className="mt-8 flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/[0.07] px-3.5 py-2.5 text-sm text-emerald-300 w-fit">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3l7 4v5c0 4.5-3 8-7 9-4-1-7-4.5-7-9V7l7-4z" /><path d="M9 12l2 2 4-4" /></svg>
              No OTP? Automatic refund guaranteed.
            </div>
          </div>

          <VaultHero />
        </div>
      </section>

      <Ticker />

      {/* how it works */}
      <section className="mx-auto max-w-6xl px-5 py-16">
        <h2 className="font-display text-center text-3xl font-bold">Three moves. Done.</h2>
        <div className="mt-9 grid gap-4 sm:grid-cols-3">
          {[
            ['01', 'Pick service & country', 'WhatsApp, Telegram, Instagram and more — across 170+ countries.'],
            ['02', 'Choose your exact tier', 'Bronze, Silver or Gold. You get exactly the tier you pay for — never a cheaper swap.'],
            ['03', 'Watch the code arrive', 'A live countdown ring tracks your SMS. Code lands on-screen the second it arrives.'],
          ].map(([n, t, b], i) => (
            <div key={n} className="vault-card animate-riseIn p-6" style={{ animationDelay: `${i * 90}ms` }}>
              <div className="font-display text-sm font-bold text-brass">{n}</div>
              <div className="font-display mt-2 text-lg font-bold">{t}</div>
              <p className="mt-1.5 text-sm leading-relaxed text-[var(--c-dim)]">{b}</p>
            </div>
          ))}
        </div>
      </section>

      {/* pricing preview */}
      <section id="pricing" className="mx-auto max-w-6xl px-5 py-10">
        <div className="flex items-end justify-between">
          <h2 className="font-display text-3xl font-bold">Today&apos;s vault rates</h2>
          <span className="text-xs text-[var(--c-dim)]">Bronze tier · from</span>
        </div>
        <div className="mt-7 grid grid-cols-2 gap-3.5 sm:grid-cols-4">
          {services.map((s, i) => (
            <div key={s.id} className="vault-card animate-riseIn p-4.5 p-5" style={{ animationDelay: `${i * 60}ms` }}>
              <ServiceGlyph type={s.service_type} />
              <div className="mt-3 truncate text-sm font-bold">{s.service_name.replace(' Number', '')}</div>
              <div className="font-display mt-1 text-xl font-bold text-brass">
                {s.from != null ? `Rs ${s.from.toLocaleString('en-PK')}` : '—'}
              </div>
              <div className="text-[11px] text-[var(--c-dim)]">{s.countries?.length || 0} countries</div>
            </div>
          ))}
        </div>
        <p className="mt-4 text-center text-xs text-[var(--c-dim)]">Sign in to see live Silver &amp; Gold availability for every country.</p>
      </section>

      {/* reviews */}
      <section id="reviews" className="mx-auto max-w-6xl px-5 py-14">
        <h2 className="font-display text-center text-3xl font-bold">Word from the vault</h2>
        <p className="mt-2 text-center text-sm text-[var(--c-dim)]">Every review below was written by a real buyer and approved by our team.</p>
        <div className="mt-8 grid gap-4 sm:grid-cols-3">
          {testimonials.slice(0, 6).map((t, i) => (
            <figure key={t.id} className="vault-card animate-riseIn p-5" style={{ animationDelay: `${i * 80}ms` }}>
              <div className="flex gap-0.5 text-brass" aria-label={`${t.rating} out of 5 stars`}>
                {Array.from({ length: 5 }).map((_, s) => <span key={s} className={s < t.rating ? '' : 'opacity-25'}>★</span>)}
              </div>
              <blockquote className="mt-2.5 text-sm leading-relaxed text-[var(--c-ink)]">“{t.comment}”</blockquote>
              <figcaption className="mt-3 text-xs font-semibold text-[var(--c-dim)]">— {t.user_name || 'Verified buyer'}</figcaption>
            </figure>
          ))}
          {testimonials.length === 0 && <p className="col-span-3 text-center text-sm text-[var(--c-dim)]">Be the first to leave a review.</p>}
        </div>
      </section>

      {/* CTA */}
      <section className="mx-auto max-w-6xl px-5 pb-20">
        <div className="vault-card brass-border-glow relative overflow-hidden p-10 text-center">
          <div className="pointer-events-none absolute -right-20 -top-20 h-64 w-64 rounded-full bg-brass/10 blur-3xl" />
          <h2 className="font-display text-3xl font-bold">The vault is open.</h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-[var(--c-dim)]">Free to join · top up with JazzCash, EasyPaisa or bank transfer · invite friends and earn commission on every order they place.</p>
          <Link href="/register" className="btn btn-brass mt-6 !px-8 !py-3 !text-[15px]">Create your account</Link>
        </div>
      </section>

      <footer className="border-t border-[var(--c-line)] py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center gap-3 px-5 text-center">
          <div className="flex items-center gap-2"><VaultMark size={22} /><span className="font-display font-bold">{siteName}</span></div>
          <p className="text-xs text-[var(--c-dim)]">
            {siteName} — instant virtual numbers &amp; OTPs. A project by <a href="https://arslan0299.vercel.app" className="font-semibold text-brass hover:underline" rel="noopener">arslan0299</a>.
          </p>
          <p className="text-[11px] text-[var(--c-dim)]">© {new Date().getFullYear()} {siteName}. All rights reserved.</p>
        </div>
      </footer>
    </div>
  );
}

function Maintenance({ message, siteName }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-5 px-6 text-center">
      <VaultMark size={64} />
      <h1 className="font-display text-4xl font-bold">Down for maintenance</h1>
      <p className="max-w-md text-[var(--c-dim)]">{message || `${siteName} is upgrading the vault. Back shortly.`}</p>
    </div>
  );
}

function ServiceGlyph({ type }) {
  const map = {
    whatsapp: '#25D366', telegram: '#229ED9', facebook: '#1877F2', instagram: '#E4405F',
    tiktok: '#69C9D0', google: '#EA4335', twitter: '#e7e9ea', openai: '#10A37F',
  };
  const letter = (type || '?')[0].toUpperCase();
  return (
    <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--c-line)]" style={{ background: `${map[type] || '#888'}1f` }}>
      <span className="font-display text-sm font-bold" style={{ color: map[type] || '#aaa' }}>{letter}</span>
    </div>
  );
}

// Animated CSS/SVG vault door — the hero visual (anime character art slots in
// here once the client confirms an art-style reference).
function VaultHero() {
  return (
    <div className="relative mx-auto flex h-[380px] w-[380px] max-w-full items-center justify-center">
      <div className="absolute inset-0 rounded-full bg-brass/[0.06] blur-2xl" />
      <svg viewBox="0 0 320 320" className="relative h-full w-full animate-spinSlow [animation-duration:36s]">
        <defs>
          <linearGradient id="vh" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#E3C566" /><stop offset="100%" stopColor="#8F7318" />
          </linearGradient>
        </defs>
        <circle cx="160" cy="160" r="140" fill="none" stroke="var(--c-line)" strokeWidth="2" />
        <circle cx="160" cy="160" r="128" fill="var(--c-surface)" stroke="url(#vh)" strokeWidth="2.5" />
        {Array.from({ length: 36 }).map((_, i) => {
          const a = (i / 36) * Math.PI * 2;
          return <line key={i} x1={160 + Math.cos(a) * 116} y1={160 + Math.sin(a) * 116} x2={160 + Math.cos(a) * 126} y2={160 + Math.sin(a) * 126} stroke="var(--c-line)" strokeWidth="2.4" />;
        })}
        <circle cx="160" cy="160" r="86" fill="none" stroke="url(#vh)" strokeWidth="3" strokeDasharray="10 7" />
        <circle cx="160" cy="160" r="58" fill="var(--c-surface-2)" stroke="url(#vh)" strokeWidth="2" />
        {Array.from({ length: 6 }).map((_, i) => {
          const a = (i / 6) * Math.PI * 2;
          return <path key={i} d={`M160 160 L ${160 + Math.cos(a) * 54} ${160 + Math.sin(a) * 54}`} stroke="url(#vh)" strokeWidth="5" strokeLinecap="round" />;
        })}
        <circle cx="160" cy="160" r="14" fill="url(#vh)" />
      </svg>
      {/* floating chips */}
      <div className="vault-card absolute -left-2 top-10 animate-riseIn px-3.5 py-2.5 text-xs shadow-lift" style={{ animationDelay: '250ms' }}>
        <div className="flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-emerald-400" /><b>OTP received</b></div>
        <div className="font-display mt-1 text-lg font-bold tracking-[0.2em] text-brass">418392</div>
      </div>
      <div className="vault-card absolute -right-3 bottom-16 animate-riseIn px-3.5 py-2.5 text-xs shadow-lift" style={{ animationDelay: '420ms' }}>
        <div className="text-[var(--c-dim)]">WhatsApp · 🇵🇰 Pakistan</div>
        <div className="mt-0.5 flex items-center gap-1.5 font-semibold text-emerald-300">Silver tier · delivered in 12s</div>
      </div>
      <div className="vault-card absolute bottom-2 left-8 animate-riseIn px-3.5 py-2 text-xs shadow-lift" style={{ animationDelay: '580ms' }}>
        <span className="text-[var(--c-dim)]">Auto-refund</span> <b className="text-brass">on-time, every time</b>
      </div>
    </div>
  );
}
