import { withUser, ok, bad } from '@/lib/api-helpers';
import { requestTopup } from '@/lib/db';

export const POST = withUser(async (req, { user }) => {
  const { amount, method, reference } = await req.json().catch(() => ({}));
  const amt = Number(amount);
  if (!amt || amt < 100) return bad('Minimum top-up amount is Rs 100.');
  if (!method) return bad('Please choose a payment method.');
  if (!reference || String(reference).trim().length < 4) return bad('Please enter the transaction reference (TID).');
  return ok(await requestTopup(user, { amount: amt, method, reference: String(reference).trim() }));
});
