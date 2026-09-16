'use client';
import { useState } from 'react';
import { api, useLive } from '@/lib/client';
import { fmtPKR, fmtDate } from '@/lib/format';
import Loader from '@/components/Loader';
import { Card, Badge, Modal, Field, Toast } from '@/components/ui';

export default function AdminUsers() {
  const [search, setSearch] = useState('');
  const { data, loading, refresh } = useLive(`/api/admin/users?search=${encodeURIComponent(search)}`, 8000);
  const [adjusting, setAdjusting] = useState(null);
  const [amount, setAmount] = useState('');
  const [subOpen, setSubOpen] = useState(false);
  const [sub, setSub] = useState({ full_name: '', email: '', password: '', role: 'support' });
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState(null);
  const users = data?.users || [];

  const flash = (type, msg) => { setToast({ type, msg }); setTimeout(() => setToast(null), 3800); };
  const act = async (body, okMsg) => {
    setBusy(true);
    const res = await api('/api/admin/users', { method: 'POST', body });
    setBusy(false);
    if (res.error) return flash('error', res.error);
    flash('ok', okMsg);
    refresh();
  };

  if (loading && !data) return <div className="grid place-items-center py-28"><Loader /></div>;

  return (
    <div className="animate-riseIn space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="font-display text-2xl font-bold">Users</h1>
        <button onClick={() => setSubOpen(true)} className="btn btn-ghost ml-auto">+ Sub-admin</button>
        <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name or email…" className="field w-64" />
      </div>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-sm">
            <thead>
              <tr className="border-b border-[var(--c-line)] text-left text-[11px] uppercase tracking-wider text-[var(--c-dim)]">
                <th className="px-4 py-3">User</th>
                <th className="px-4 py-3">Wallet</th>
                <th className="px-4 py-3">VIP</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Joined</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--c-line)]">
              {users.map((u) => (
                <tr key={u.id} className="transition-colors hover:bg-white/[0.02]">
                  <td className="px-4 py-3">
                    <div className="font-semibold">{u.full_name}</div>
                    <div className="text-[11px] text-[var(--c-dim)]">{u.email}</div>
                  </td>
                  <td className="px-4 py-3 font-bold">{fmtPKR(u.wallet_balance)}</td>
                  <td className="px-4 py-3"><span className="text-xs">{u.vip_tier_id === 3 ? '🥇 Gold' : u.vip_tier_id === 2 ? '🥈 Silver' : '🥉 Bronze'}</span></td>
                  <td className="px-4 py-3"><Badge tone={u.role === 'user' ? 'dim' : 'brass'}>{u.role}</Badge></td>
                  <td className="px-4 py-3 text-xs text-[var(--c-dim)]">{fmtDate(u.created_at)}</td>
                  <td className="px-4 py-3"><Badge tone={u.status === 'active' ? 'emerald' : 'rust'}>{u.status}</Badge></td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-1.5">
                      <button onClick={() => { setAdjusting(u); setAmount(''); }} className="btn btn-ghost !px-2.5 !py-1.5 !text-xs">Adjust ₨</button>
                      {u.status === 'active' ? (
                        <button onClick={() => act({ action: 'ban', userId: u.id }, `${u.full_name} banned.`)} disabled={busy || u.role !== 'user'} className="btn btn-danger !px-2.5 !py-1.5 !text-xs" title={u.role !== 'user' ? 'Admins cannot be banned' : 'Ban user'}>Ban</button>
                      ) : (
                        <button onClick={() => act({ action: 'unban', userId: u.id }, `${u.full_name} unbanned.`)} disabled={busy} className="btn btn-emerald !px-2.5 !py-1.5 !text-xs">Unban</button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal open={!!adjusting} onClose={() => setAdjusting(null)} title={`Adjust wallet — ${adjusting?.full_name || ''}`}>
        <div className="space-y-3.5">
          <p className="text-sm text-[var(--c-dim)]">Current balance: <b className="text-[var(--c-ink)]">{fmtPKR(adjusting?.wallet_balance || 0)}</b></p>
          <Field label="Amount (+ credit / − debit)" hint="Use e.g. 500 to credit, -500 to debit.">
            <input type="number" value={amount} onChange={(e) => setAmount(e.target.value)} className="field" placeholder="500 or -500" />
          </Field>
          <button onClick={async () => {
            if (!amount || Number(amount) === 0) return;
            await act({ action: 'adjust', userId: adjusting.id, value: Number(amount) }, 'Wallet adjusted & logged.');
            setAdjusting(null);
          }} disabled={busy || !amount} className="btn btn-brass w-full">Apply adjustment</button>
        </div>
      </Modal>

      <Modal open={subOpen} onClose={() => setSubOpen(false)} title="Create sub-admin (limited role)">
        <div className="space-y-3.5">
          <Field label="Full name"><input value={sub.full_name} onChange={(e) => setSub((s) => ({ ...s, full_name: e.target.value }))} className="field" /></Field>
          <Field label="Email"><input value={sub.email} onChange={(e) => setSub((s) => ({ ...s, email: e.target.value }))} className="field" placeholder="staff@vaultline.app" /></Field>
          <Field label="Password"><input value={sub.password} onChange={(e) => setSub((s) => ({ ...s, password: e.target.value }))} className="field" placeholder="min 6 characters" /></Field>
          <Field label="Role" hint="Support role can only open Chat & Tickets.">
            <select value={sub.role} onChange={(e) => setSub((s) => ({ ...s, role: e.target.value }))} className="field">
              <option value="support">support (chat + tickets only)</option>
              <option value="admin">admin (full panel)</option>
            </select>
          </Field>
          <button onClick={async () => {
            setBusy(true);
            const res = await api('/api/admin/users', { method: 'POST', body: { action: 'create-subadmin', ...sub } });
            setBusy(false);
            if (res.error) return flash('error', res.error);
            setSubOpen(false);
            setSub({ full_name: '', email: '', password: '', role: 'support' });
            flash('ok', 'Sub-admin created.');
            refresh();
          }} disabled={busy} className="btn btn-brass w-full">Create account</button>
        </div>
      </Modal>
      <Toast toast={toast} />
    </div>
  );
}
