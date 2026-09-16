import { getSettings } from '@/lib/db';

export const dynamic = 'force-dynamic';

export default async function sitemap() {
  const base = (process.env.NEXT_PUBLIC_SITE_URL || 'https://vaultline.vercel.app').replace(/\/$/, '');
  const s = await getSettings().catch(() => ({}));
  const now = new Date();
  return [
    { url: `${base}/`, lastModified: now, changeFrequency: 'daily', priority: 1 },
    { url: `${base}/login`, lastModified: now, changeFrequency: 'monthly', priority: 0.3 },
    { url: `${base}/register`, lastModified: now, changeFrequency: 'monthly', priority: 0.6 },
  ];
}
