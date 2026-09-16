'use client';
import { useEffect, useState } from 'react';
import { api, useLive } from '@/lib/client';
import { fmtDate } from '@/lib/format';
import Loader from '@/components/Loader';
import { Card, Field, Toggle, Toast } from '@/components/ui';

export default function ProfilePage() {
  const { data, loading } = useLive('/api/me', 20000);
  const [name, setName] = useState('');
  const [pw, setPw] = useState({ current: '', next: '' });
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState(null);

  useEffect(() => { if (data?.user) setName(data.user.full_name || ''); }, [data]);

  const flash = (type, msg) => { setToast({ type, msg }); setTimeout(() => setToast(null), 3500); };

  const saveProfile = async () => {
    setBusy(true);
    const res = await api('/api/profile', { method: 'POST', body: { full_name: name } });
    setBusy(false);
    res.error ? flash('error', res.error) : flash('ok', 'Profile updated.');
  };
  const changePassword = async () => {
    setBusy(true);
    const res = await api('/api/profile', { method: 'POST', body: { currentPassword: pw.current, newPassword: pw.next } });
    setBusy(false);
    if (res.error) return flash('error', res.error);
    setPw({ current: '', next: '' });
    flash('ok', 'Password changed.');
  };
  const toggle2fa = async (v) => {
    const res = await api('/api/profile', { method: 'POST', body: { twoFa: v } });
    res.error ? flash('error', res.error) : flash('ok', v ? '2FA enabled.' : '2FA disabled.');
  };

  if (loading || !data) return <div className="grid place-items-center py-28"><Loader /></div>;
  const { user, vip } = data;

  return (
    <div className="animate-riseIn mx-auto max-w-2xl space-y-5">
      <h1 className="font-display text-2xl font-bold">Profile</h1>

      <Card className="flex flex-wrap items-center gap-5 p-6">
        <div className="grid h-16 w-16 place-items-center rounded-full bg-gradient-to-br from-brass to-brass-deep font-display text-2xl font-black text-[#14100a]">
          {(user.full_name || 'U')[0].toUpperCase()}
        </div>
        <div className="min-w-0 flex-1">
          <div className="font-display text-xl font-bold">{user.full_name}</div>
          <div className="text-sm text-[var(--c-dim)]">{user.email}</div>
          <div className="mt-1 text-xs text-[var(--c-dim)]">Member since {fmtDate(user.created_at)} · {vip?.tier_name || 'Bronze'} VIP</div>
        </div>
      </Card>

      <Card className="space-y-4 p-6">
        <h3 className="font-display text-base font-bold">Personal info</h3>
        <Field label="Full name"><input value={name} onChange={(e) => setName(e.target.value)} className="field" /></Field>
        <Field label="Email"><input value={user.email} disabled className="field opacity-60" /></Field>
        <button onClick={saveProfile} disabled={busy} className="btn btn-brass">Save changes</button>
      </Card>

      <Card className="space-y-4 p-6">
        <h3 className="font-display text-base font-bold">Security</h3>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Current password"><input type="password" value={pw.current} onChange={(e) => setPw((p) => ({ ...p, current: e.target.value }))} className="field" placeholder="••••••••" /></Field>
          <Field label="New password"><input type="password" value={pw.next} onChange={(e) => setPw((p) => ({ ...p, next: e.target.value }))} className="field" placeholder="min 6 characters" /></Field>
        </div>
        <button onClick={changePassword} disabled={busy || !pw.next} className="btn btn-ghost">Change password</button>
        <div className="hairline border-t pt-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="text-sm font-semibold">Two-factor authentication (email OTP)</div>
              <div className="text-xs text-[var(--c-dim)]">Extra layer of protection on sign-in.</div>
            </div>
            <Toggle checked={!!user.two_fa_enabled} onChange={toggle2fa} />
          </div>
        </div>
      </Card>

      <Card className="p-6">
        <h3 className="font-display text-base font-bold">Notifications</h3>
        <p className="mt-1 text-xs text-[var(--c-dim)]">Order updates, promos and bonus alerts appear in the bell menu. Refund and OTP alerts are always on.</p>
      </Card>
      <Toast toast={toast} />
    </div>
  );
}
