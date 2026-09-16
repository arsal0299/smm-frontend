import { withAdmin, ok, bad } from '@/lib/api-helpers';
import { getSettings, publicSettings, updateSettings } from '@/lib/db';

const ALLOWED = [
  'site_name', 'seo_title', 'seo_meta_description', 'seo_keywords',
  'maintenance_mode', 'maintenance_message', 'loading_style', 'loading_gif_url',
  'support_whatsapp_number', 'otp_wait_timeout_seconds', 'cancel_lock_seconds',
  'referral_commission_percent', 'referral_min_payout', 'global_margin_percent',
];

export const GET = withAdmin(async () => {
  return ok({ settings: await getSettings() });
});

export const POST = withAdmin(async (req, { user }) => {
  const body = await req.json().catch(() => ({}));
  const patch = {};
  for (const k of ALLOWED) if (k in body) patch[k] = body[k];
  if (patch.otp_wait_timeout_seconds != null) patch.otp_wait_timeout_seconds = Math.max(60, Number(patch.otp_wait_timeout_seconds) || 300);
  if (patch.cancel_lock_seconds != null) patch.cancel_lock_seconds = Math.max(0, Math.round(Number(patch.cancel_lock_seconds) || 17));
  if (patch.global_margin_percent != null) patch.global_margin_percent = Math.max(0, Number(patch.global_margin_percent) || 0);
  if (patch.loading_gif_url != null && patch.loading_gif_url && !/^https?:\/\//.test(patch.loading_gif_url)) {
    return bad('The GIF URL must start with https:// (or leave it empty).');
  }
  const updated = await updateSettings(patch, user.id);
  return ok({ settings: updated, public: publicSettings(updated) });
});
