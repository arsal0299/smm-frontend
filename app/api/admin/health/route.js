import { withAdmin, ok } from '@/lib/api-helpers';
import { latestHealth } from '@/lib/db';

export const GET = withAdmin(async () => {
  return ok({ health: await latestHealth() });
});
