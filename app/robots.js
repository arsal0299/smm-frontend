export default function robots() {
  const base = (process.env.NEXT_PUBLIC_SITE_URL || 'https://vaultline.vercel.app').replace(/\/$/, '');
  return {
    rules: [
      { userAgent: '*', allow: '/', disallow: ['/admin', '/dashboard', '/api'] },
    ],
    sitemap: `${base}/sitemap.xml`,
  };
}
