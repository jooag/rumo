import "server-only";
import { invalidate } from "./cache";

/** Redis key namespaces shared across features. */
export const DASHBOARD_PREFIX = "dashboard:v1:";
export const TUTOR_ANSWER_PREFIX = "tutor:answer:v1:";

/**
 * Drop every cached dashboard metric. Call after any write that changes
 * enrollments, progress, or the course catalog. Fails open (logs only).
 */
export async function invalidateDashboard(): Promise<void> {
  await invalidate(`${DASHBOARD_PREFIX}*`);
}
