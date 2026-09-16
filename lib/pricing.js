import { round2 } from './format';

// Margin resolution order (most specific wins):
//   1. exact service+country+tier override  (service_country_tiers.margin_override_percent)
//   2. country-level override               (countries.default_margin_percent)
//   3. service-level override               (services.default_margin_percent)
//   4. global default                       (platform_settings.global_margin_percent)
export function resolveMarginPercent({ tierRow, country, service, settings }) {
  if (tierRow?.margin_override_percent != null) return Number(tierRow.margin_override_percent);
  if (country?.default_margin_percent != null) return Number(country.default_margin_percent);
  if (service?.default_margin_percent != null) return Number(service.default_margin_percent);
  return Number(settings?.global_margin_percent ?? 25);
}

// Final price for a user: resolved margin, then VIP discount off the
// margin, plus the VIP cashback amount they'd earn back.
export function priceForUser({ tierRow, country, service, settings, vip }) {
  const base = Number(tierRow.mrf_base_price || 0);
  let margin = resolveMarginPercent({ tierRow, country, service, settings });
  const vipDiscount = vip ? Number(vip.margin_discount_percent || 0) : 0;
  margin = Math.max(0, margin - vipDiscount);
  const price = round2(base * (1 + margin / 100));
  const cashbackPercent = vip ? Number(vip.cashback_percent || 0) : 0;
  const cashback = round2((price * cashbackPercent) / 100);
  return { base, margin, price, cashback, vipApplied: Boolean(vip) };
}

export const TIER_NAMES = { 1: 'Bronze', 2: 'Silver', 3: 'Gold', 4: 'Platinum' };
export const tierName = (n) => TIER_NAMES[n] || `Tier ${n}`;
