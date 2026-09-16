'use client';
import { useEffect, useState } from 'react';
import { api, useLive } from '@/lib/client';
import Loader from '@/components/Loader';
import { Card, Field, Toggle, Tabs, Toast } from '@/components/ui';

const TABS = [
  { id: 'identity', label: 'Site identity & SEO' },
  { id: 'maintenance', label: 'Maintenance' },
  { id: 'appearance', label: 'Loading animation' },
  { id: 'operations', label: 'Support & timing' },
  { id: 'referral', label: 'Referral & VIP' },
];

export default function AdminSettings() {
  const { data, loading, refresh } = useLive('/api/admin/settings', 30000);
  const { data: vipData, refresh: vipRefresh } = useLive('/api/admin/vip', 60000);
  const [tab, setTab] = useState('identity');
  const [form, setForm] = useState({});
  const [vip, setVip] = useState([]);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState(null);

  useEffect(() => { if (data?.settings) setForm(data.settings); }, [data]);
  useEffect(() => { if (vipData?.tiers) setVip(vipData.tiers); }, [vipData]);

  const flash = (type, msg) => { setToast({ type, msg }); setTimeout(() => setToast(null), 3800); };
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const setBool = (k) => (v) => setForm((f) => ({ ...f, [k]: v }));

  const save = async (extra = {}) => {
    setBusy(true);
    const res = await api('/api/admin/settings', { method: 'POST', body: { ...form, ...extra } });
    setBusy(false);
    if (res.error) return flash('error', res.error);
    flash('ok', 'Settings saved — live immediately, no redeploy needed.');
    refresh();
  };

  const saveVip = async () => {
    setBusy(true);
    const res = await api('/api/admin/vip', { method: 'POST', body: { tiers: vip } });
    setBusy(false);
    if (res.error) return flash('error', res.error);
    flash('ok', 'VIP tiers updated.');
    vipRefresh();
  };

  if (loading || !data) return <div className="grid place-items-center py-28"><Loader /></div>;

  return (
    <div className="animate-riseIn space-y-4">
      <h1 className="font-display text-2xl font-bold">Settings</h1>
      <Tabs tabs={TABS} active={tab} onChange={setTab} />

      {tab === 'identity' && (
        <Card className="space-y-4 p-6">
          <Field label="Site name" hint="Propagates to page titles, header, emails — no redeploy needed.">
            <input value={form.site_name || ''} onChange={set('site_name')} className="field" />
          </Field>
          <Field label="SEO title"><input value={form.seo_title || ''} onChange={set('seo_title')} className="field" /></Field>
          <Field label="Meta description"><textarea rows={2} value={form.seo_meta_description || ''} onChange={set('seo_meta_description')} className="field resize-none" /></Field>
          <Field label="Keywords" hint="Comma separated."><input value={form.seo_keywords || ''} onChange={set('seo_keywords')} className="field" /></Field>
          <p className="rounded-xl border border-[var(--c-line)] bg-[var(--c-surface-2)] px-4 py-3 text-xs leading-relaxed text-[var(--c-dim)]">
            Structured data (schema.org), sitemap.xml and robots.txt read these fields automatically.
            The footer credit links to <b className="text-brass">arslan0299</b> for the SEO backlink plan.
          </p>
          <button onClick={() => save()} disabled={busy} className="btn btn-brass">Save identity &amp; SEO</button>
        </Card>
      )}

      {tab === 'maintenance' && (
        <Card className="space-y-4 p-6">
          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="text-sm font-bold">Maintenance mode</div>
              <p className="text-xs text-[var(--c-dim)]">All non-admin visitors see the maintenance page instantly.</p>
            </div>
            <Toggle checked={!!form.maintenance_mode} onChange={(v) => save({ maintenance_mode: v })} label={form.maintenance_mode ? 'ON' : 'OFF'} />
          </div>
          <Field label="Maintenance message"><textarea rows={3} value={form.maintenance_message || ''} onChange={set('maintenance_message')} className="field resize-none" /></Field>
          <button onClick={() => save()} disabled={busy} className="btn btn-brass">Save message</button>
        </Card>
      )}

      {tab === 'appearance' && (
        <Card className="space-y-5 p-6">
          <div>
            <div className="text-sm font-bold">Site-wide loading animation</div>
            <p className="text-xs text-[var(--c-dim)]">Shown wherever the site loads data. Choose a preset or upload a custom GIF.</p>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {['ring', 'dots', 'pulse-orb', 'custom-gif'].map((styleId) => (
              <button key={styleId} onClick={() => setForm((f) => ({ ...f, loading_style: styleId }))}
                className={`focus-ring flex flex-col items-center gap-3 rounded-2xl border p-4 transition-all ${form.loading_style === styleId ? 'border-brass bg-brass/[0.1] shadow-brassGlow' : 'border-[var(--c-line)] hover:border-brass/50'}`}>
                <MiniPreview styleId={styleId} gifUrl={form.loading_gif_url} />
                <span className="text-xs font-bold capitalize">{styleId === 'custom-gif' ? 'Custom GIF' : styleId.replace('-', ' ')}</span>
              </button>
            ))}
          </div>
          <Field label="Custom GIF URL" hint="Direct link to a .gif — used when 'Custom GIF' is selected.">
            <input value={form.loading_gif_url || ''} onChange={set('loading_gif_url')} className="field" placeholder="https://…/loader.gif" />
          </Field>
          <button onClick={() => save()} disabled={busy} className="btn btn-brass">Save appearance</button>
        </Card>
      )}

      {tab === 'operations' && (
        <Card className="space-y-4 p-6">
          <Field label="Support WhatsApp number" hint="Digits only with country code, e.g. 923001234567 — powers the floating WhatsApp button.">
            <input value={form.support_whatsapp_number || ''} onChange={set('support_whatsapp_number')} className="field" />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="OTP wait timeout (seconds)" hint="No OTP within this window → order auto-expires & auto-refunds.">
              <input type="number" value={form.otp_wait_timeout_seconds ?? 300} onChange={set('otp_wait_timeout_seconds')} className="field" />
            </Field>
            <Field label="Cancel lock (seconds)" hint="Matches the provider's ~17s lock before cancel is allowed.">
              <input type="number" value={form.cancel_lock_seconds ?? 17} onChange={set('cancel_lock_seconds')} className="field" />
            </Field>
          </div>
          <button onClick={() => save()} disabled={busy} className="btn btn-brass">Save operations</button>
        </Card>
      )}

      {tab === 'referral' && (
        <div className="space-y-4">
          <Card className="space-y-4 p-6">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Referral commission (%)" hint="Credit to referrer when their invite completes a first order.">
                <input type="number" value={form.referral_commission_percent ?? 10} onChange={set('referral_commission_percent')} className="field" />
              </Field>
              <Field label="Minimum referral payout (Rs)">
                <input type="number" value={form.referral_min_payout ?? 500} onChange={set('referral_min_payout')} className="field" />
              </Field>
            </div>
            <button onClick={() => save()} disabled={busy} className="btn btn-brass">Save referral rules</button>
          </Card>

          <Card className="p-6">
            <h3 className="font-display text-base font-bold">VIP tiers (user loyalty levels)</h3>
            <p className="mt-1 text-xs text-[var(--c-dim)]">Higher VIP = bigger discount off the margin + cashback on every order + priority support.</p>
            <div className="mt-4 space-y-3">
              {vip.map((t, i) => (
                <div key={t.id} className="grid grid-cols-2 items-end gap-3 rounded-2xl border border-[var(--c-line)] p-4 sm:grid-cols-5">
                  <div className="col-span-2 sm:col-span-1">
                    <div className="font-display font-bold">{t.tier_name}</div>
                    <div className="text-[11px] text-[var(--c-dim)]">VIP level</div>
                  </div>
                  <Field label="Min spend (Rs)">
                    <input type="number" value={t.min_total_spend} onChange={(e) => setVip((rows) => rows.map((r, j) => j === i ? { ...r, min_total_spend: e.target.value } : r))} className="field !py-2 !text-sm" />
                  </Field>
                  <Field label="Discount %">
                    <input type="number" value={t.margin_discount_percent} onChange={(e) => setVip((rows) => rows.map((r, j) => j === i ? { ...r, margin_discount_percent: e.target.value } : r))} className="field !py-2 !text-sm" />
                  </Field>
                  <Field label="Cashback %">
                    <input type="number" value={t.cashback_percent} onChange={(e) => setVip((rows) => rows.map((r, j) => j === i ? { ...r, cashback_percent: e.target.value } : r))} className="field !py-2 !text-sm" />
                  </Field>
                  <Toggle checked={!!t.priority_support} onChange={(v) => setVip((rows) => rows.map((r, j) => j === i ? { ...r, priority_support: v } : r))} label="Priority" />
                </div>
              ))}
            </div>
            <button onClick={saveVip} disabled={busy} className="btn btn-brass mt-4">Save VIP tiers</button>
          </Card>
        </div>
      )}
      <Toast toast={toast} />
    </div>
  );
}

function MiniPreview({ styleId, gifUrl }) {
  if (styleId === 'custom-gif') {
    return gifUrl
      ? // eslint-disable-next-line @next/next/no-img-element
        <img src={gifUrl} alt="Custom GIF preview" className="h-10 w-10 rounded-lg object-cover" />
      : <div className="grid h-10 w-10 place-items-center rounded-lg border border-dashed border-[var(--c-line)] text-xs text-[var(--c-dim)]">GIF</div>;
  }
  if (styleId === 'dots') return <div className="flex gap-1">{[0, 1, 2].map((i) => <span key={i} className="h-2 w-2 animate-pulseSoft rounded-full bg-brass" style={{ animationDelay: `${i * 0.2}s` }} />)}</div>;
  if (styleId === 'pulse-orb') return <div className="h-9 w-9 animate-orb rounded-full" style={{ background: 'radial-gradient(circle at 35% 30%, #e8cf7a 0%, #C9A227 45%, #6e5a10 100%)' }} />;
  return (
    <svg width="36" height="36" viewBox="0 0 50 50" className="animate-spinSlow">
      <circle cx="25" cy="25" r="20" fill="none" stroke="var(--c-line)" strokeWidth="5" />
      <circle cx="25" cy="25" r="20" fill="none" stroke="var(--brass)" strokeWidth="5" strokeLinecap="round" strokeDasharray="70 155" />
    </svg>
  );
}
