'use client';
import { useLive } from '@/lib/client';
import { fmtDateTime } from '@/lib/format';
import Loader from '@/components/Loader';
import { Card, Badge, EmptyState } from '@/components/ui';

const ACTION_TONES = {
  update_settings: 'brass', set_global_margin: 'brass', set_service_margin: 'brass', set_country_margin: 'brass', set_tier_margin: 'brass',
  toggle_maintenance: 'rust', cancel_order: 'rust', manual_refund: 'rust', ban_user: 'rust', unban_user: 'emerald',
  topup_decision: 'emerald', adjust_balance: 'brass', create_subadmin: 'sky', sync_catalog: 'sky', moderate_testimonial: 'dim',
  update_vip_tiers: 'brass', set_announcement: 'sky', ticket_status: 'dim',
};

export default function AdminAudit() {
  const { data, loading } = useLive('/api/admin/audit', 8000);
  if (loading && !data) return <div className="grid place-items-center py-28"><Loader /></div>;
  const log = data?.log || [];

  return (
    <div className="animate-riseIn space-y-4">
      <h1 className="font-display text-2xl font-bold">Audit Log</h1>
      <p className="text-sm text-[var(--c-dim)]">Every admin action with who did it and what changed (old → new).</p>
      {log.length === 0 ? (
        <EmptyState icon="⌗" title="No admin actions logged yet" body="Margin changes, maintenance toggles, refunds and more will appear here." />
      ) : (
        <Card className="divide-y divide-[var(--c-line)] overflow-hidden">
          {log.map((r) => (
            <div key={r.id} className="flex flex-wrap items-center gap-3 px-5 py-3">
              <Badge tone={ACTION_TONES[r.action] || 'dim'}>{r.action.replaceAll('_', ' ')}</Badge>
              <div className="min-w-0 flex-1">
                <div className="text-sm"><b>{r.admin_name || 'Admin'}</b> <span className="text-[var(--c-dim)]">· {r.target || '—'}</span></div>
                <div className="mt-0.5 truncate font-mono text-[11px] text-[var(--c-dim)]">
                  {JSON.stringify(r.old_value)} → {JSON.stringify(r.new_value)}
                </div>
              </div>
              <span className="text-xs text-[var(--c-dim)]">{fmtDateTime(r.created_at)}</span>
            </div>
          ))}
        </Card>
      )}
    </div>
  );
}
