import { withAdmin, ok } from '@/lib/api-helpers';
import { listAudit } from '@/lib/db';

export const GET = withAdmin(async () => {
  return ok({ log: await listAudit() });
});
