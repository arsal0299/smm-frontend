import './globals.css';
import { getSettings } from '@/lib/db';

export async function generateMetadata() {
  const s = await getSettings().catch(() => ({}));
  const siteName = s?.site_name || 'Vaultline';
  const title = s?.seo_title || `${siteName} — Virtual Numbers & Instant OTPs`;
  const description = s?.seo_meta_description || 'Buy virtual numbers and receive OTP codes instantly. Automatic refund if no OTP arrives.';
  return {
    title: { default: title, template: `%s · ${siteName}` },
    description,
    keywords: s?.seo_keywords || 'virtual numbers, otp',
    openGraph: { title, description, type: 'website' },
  };
}

const themeScript = `(function(){try{var t=localStorage.getItem('vault-theme')||'dark';document.documentElement.setAttribute('data-theme',t);}catch(e){}})();`;

export default function RootLayout({ children }) {
  return (
    <html lang="en" data-theme="dark">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        {/* Fraunces (display serif) + Manrope (UI sans) — the Vault type system */}
        <link
          href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,400;9..144,600;9..144,700;9..144,900&family=Manrope:wght@400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        {children}
      </body>
    </html>
  );
}
