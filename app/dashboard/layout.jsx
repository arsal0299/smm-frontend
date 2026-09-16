import { redirect } from 'next/navigation';
import { currentUser } from '@/lib/api-helpers';
import { getSettings, activeAnnouncement } from '@/lib/db';
import AppShell, { VaultMark } from '@/components/AppShell';
import ChatWidget from '@/components/ChatWidget';
import WhatsAppFloat from '@/components/WhatsAppFloat';

export const dynamic = 'force-dynamic';

export default async function DashboardLayout({ children }) {
  const user = await currentUser();
  if (!user) redirect('/login');
  const settings = await getSettings().catch(() => ({}));
  const announcement = await activeAnnouncement().catch(() => null);

  if (settings?.maintenance_mode && user.role === 'user') {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-5 px-6 text-center">
        <VaultMark size={64} />
        <h1 className="font-display text-4xl font-bold">Down for maintenance</h1>
        <p className="max-w-md text-[var(--c-dim)]">{settings.maintenance_message || 'We are upgrading the vault. Back shortly.'}</p>
      </div>
    );
  }

  return (
    <AppShell user={user} siteName={settings?.site_name || 'Vaultline'} announcement={announcement?.message}>
      {children}
      {user.role === 'user' && <ChatWidget />}
      <WhatsAppFloat number={settings?.support_whatsapp_number} />
    </AppShell>
  );
}
