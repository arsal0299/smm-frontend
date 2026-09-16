import { withAdmin, ok, bad } from '@/lib/api-helpers';
import { adminListTestimonials, adminModerateTestimonial } from '@/lib/db';

export const GET = withAdmin(async () => {
  return ok({ testimonials: await adminListTestimonials() });
});

export const POST = withAdmin(async (req, { user }) => {
  const { id, approved, featured, remove } = await req.json().catch(() => ({}));
  if (!id) return bad('id is required.');
  if (remove) {
    // soft-moderate: reject (unapprove) rather than hard delete keeps history
    const res = await adminModerateTestimonial(id, { approved: false, featured: false }, user);
    if (res.error) return bad(res.error);
    return ok(res);
  }
  const res = await adminModerateTestimonial(id, { approved, featured }, user);
  if (res.error) return bad(res.error);
  return ok(res);
});
