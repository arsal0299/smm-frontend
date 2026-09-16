import { withUser, ok, bad } from '@/lib/api-helpers';
import { publicTestimonials, createTestimonial } from '@/lib/db';

export const GET = withUser(async () => {
  return ok({ testimonials: await publicTestimonials() });
});

export const POST = withUser(async (req, { user }) => {
  const { rating, comment } = await req.json().catch(() => ({}));
  const r = Number(rating);
  if (!r || r < 1 || r > 5) return bad('Please pick a star rating from 1 to 5.');
  if (!comment || String(comment).trim().length < 10) return bad('Please write at least a short sentence (10+ characters).');
  return ok(await createTestimonial(user, r, String(comment).trim().slice(0, 500)));
});
