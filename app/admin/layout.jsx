import { redirect } from 'next/navigation';
import { currentUser } from '@/lib/api-helpers';
import { getSettings } from '@/lib/db';
import AdminShell from '@/components/AdminShell';

export const dynamic = 'force-dynamic';

export default async function AdminLayout({ children }) {
  const user = await currentUser();
  if (!user) redirect('/login');
  if (user.role === 'user') redirect('/dashboard');
  const settings = await getSettings().catch(() => ({}));
  return <AdminShell user={user} siteName={settings?.site_name || 'Vaultline'}>{children}</AdminShell>;
}
