import { getSettings, publicSettings } from '@/lib/db';

// tiny public endpoint for widgets (loading animation prefs, site name)
export async function GET() {
  const s = await getSettings().catch(() => ({}));
  return Response.json({
    site_name: s?.site_name || 'Vaultline',
    loading_style: s?.loading_style || 'ring',
    loading_gif_url: s?.loading_gif_url || '',
    support_whatsapp_number: s?.support_whatsapp_number || '',
  });
}
