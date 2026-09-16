'use client';
import { useMemo, useState } from 'react';
import { api, useLive } from '@/lib/client';
import { fmtPKR } from '@/lib/format';
import Loader from '@/components/Loader';
import { Card, Badge, Tabs, Toggle, Toast } from '@/components/ui';

// Margin resolution shown to admin: exact tier override > country > service > global.
export default function AdminCatalog() {
  const { data, loading, refresh } = useLive('/api/admin/catalog', 20000);
  const { data: settingsData } = useLive('/api/admin/settings', 60000);
  const [serviceId, setServiceId] = useState(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState(null);

  const catalog = data?.catalog || [];
  const globalMargin = settingsData?.settings?.global_margin_percent ?? 25;
  const service = catalog.find((s) => s.id === serviceId) || catalog[0];

  const flash = (type, msg) => { setToast({ type, msg }); setTimeout(() => setToast(null), 3500); };
  const post = async (body, okMsg) => {
    setBusy(true);
    const res = await api('/api/admin/catalog', { method: 'POST', body });
    setBusy(false);
    if (res.error) return flash('error', res.error);
    if (okMsg) flash('ok', okMsg);
    refresh();
  };

  if (loading || !data) return <div className="grid place-items-center py-28"><Loader /></div>;

  return (
    <div className="animate-riseIn space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="font-display text-2xl font-bold">Services &amp; Margins</h1>
        <div className="ml-auto flex items-center gap-2">
          <span className="text-xs text-[var(--c-dim)]">Global default margin: <b className="text-brass">{globalMargin}%</b></span>
          <button onClick={() => post({ action: 'sync' }, 'Catalog synced from provider — prices refreshed.')} disabled={busy} className="btn btn-ghost !py-2">⟳ Sync from provider</button>
        </div>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {catalog.map((s) => (
          <button key={s.id} onClick={() => setServiceId(s.id)}
            className={`focus-ring rounded-full border px-3.5 py-1.5 text-xs font-bold transition-colors ${service?.id === s.id ? 'border-brass/60 bg-brass/15 text-brass' : 'border-[var(--c-line)] text-[var(--c-dim)] hover:text-[var(--c-ink)]'}`}>
            {s.service_name.replace(' Number', '')} {!s.enabled_on_site && '⛔'}
          </button>
        ))}
      </div>

      {service && (
        <>
          <Card className="flex flex-wrap items-center gap-4 p-5">
            <div className="min-w-0 flex-1">
              <div className="font-display text-lg font-bold">{service.service_name}</div>
              <div className="text-xs text-[var(--c-dim)]">
                Service margin override: <b className="text-brass">{service.default_margin_percent != null ? `${service.default_margin_percent}%` : `global (${globalMargin}%)`}</b>
              </div>
            </div>
            <MarginInput level="service" label="Service margin %" id={service.id} value={service.default_margin_percent ?? ''} onPost={post} placeholder={`global ${globalMargin}%`} />
            <Toggle checked={service.enabled_on_site} onChange={(v) => post({ action: 'toggle', kind: 'service', id: service.id, enabled: v })} label="Enabled on site" />
          </Card>

          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] text-sm">
                <thead>
                  <tr className="border-b border-[var(--c-line)] text-left text-[11px] uppercase tracking-wider text-[var(--c-dim)]">
                    <th className="px-4 py-3">Country</th>
                    <th className="px-4 py-3">Tier</th>
                    <th className="px-4 py-3">Base cost</th>
                    <th className="px-4 py-3">Country margin</th>
                    <th className="px-4 py-3">Exact tier margin override</th>
                    <th className="px-4 py-3">Active</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--c-line)]">
                  {service.countries.map((c) => (
                    c.tiers.map((t) => (
                      <tr key={t.id} className="transition-colors hover:bg-white/[0.02]">
                        <td className="px-4 py-2.5">
                          {c.tiers.indexOf(t) === 0 && <b>{c.flag_emoji} {c.name}</b>}
                          {c.tiers.indexOf(t) === 0 && <div className="text-[11px] text-[var(--c-dim)]">{c.code}</div>}
                        </td>
                        <td className="px-4 py-2.5 text-brass">{t.tier_rank || `Tier ${t.tier_number}`}</td>
                        <td className="px-4 py-2.5">{fmtPKR(t.mrf_base_price)}</td>
                        <td className="px-4 py-2.5 w-44">
                          {c.tiers.indexOf(t) === 0 ? (
                            <MarginInput level="country" id={c.id} value={c.default_margin_percent ?? ''} onPost={post} placeholder="global" compact />
                          ) : <span className="text-[11px] text-[var(--c-dim)]">↑ shared per country</span>}
                        </td>
                        <td className="px-4 py-2.5 w-48">
                          <MarginInput level="tier" id={t.id} value={t.margin_override_percent ?? ''} onPost={post} placeholder="most specific — wins" compact />
                        </td>
                        <td className="px-4 py-2.5">
                          <Toggle checked={t.is_active !== false} onChange={(v) => post({ action: 'toggle', kind: 'tier', id: t.id, enabled: v }, null)} />
                        </td>
                      </tr>
                    ))
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}

      <p className="rounded-xl border border-[var(--c-line)] bg-[var(--c-surface)] px-4 py-3 text-xs leading-relaxed text-[var(--c-dim)]">
        <b className="text-[var(--c-ink)]">Resolution order:</b> exact tier override → country margin → service margin → global default.
        A blank field means “fall through to the next level”.
      </p>
      <Toast toast={toast} />
    </div>
  );
}

function MarginInput({ level, id, value, onPost, placeholder, compact }) {
  const [val, setVal] = useState(value ?? '');
  const [dirty, setDirty] = useState(false);
  const save = () => {
    if (!dirty) return;
    setDirty(false);
    onPost({ action: 'margin', level, id, value: val === '' ? null : Number(val) }, 'Margin saved.');
  };
  return (
    <input
      type="number"
      value={val}
      placeholder={placeholder}
      onChange={(e) => { setVal(e.target.value); setDirty(true); }}
      onBlur={save}
      onKeyDown={(e) => e.key === 'Enter' && save()}
      className={`field ${compact ? '!px-2.5 !py-1.5 !text-xs' : '!py-1.5 !text-xs'} ${dirty ? '!border-brass' : ''}`}
      aria-label={`${level} margin percent`}
    />
  );
}
