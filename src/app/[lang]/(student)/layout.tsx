import { StudentShell } from "@/components/layout/student-shell";
import { requirePageUser } from "@/server/auth/guards";

/*
 * Auth-gated shell. The layout blocks on the (per-request memoized) session read so anonymous
 * visitors get a real HTTP redirect to /login instead of a flash of the shell skeleton.
 * `instant = false` opts this segment out of instant-navigation prerendering, which cannot run
 * without cookies anyway; child pages keep their own <Suspense>/loading.tsx boundaries.
 * Authorization is still enforced again in every page/handler that reads data.
 */
export const instant = false;

export default async function StudentLayout({ children }: { children: React.ReactNode }) {
  const { user } = await requirePageUser();
  return (
    <StudentShell
      user={{
        name: user.name,
        email: user.email,
        role: user.role === "admin" ? "admin" : "student",
        isGuest: !!(user as { isGuest?: boolean }).isGuest,
      }}
    >
      {children}
    </StudentShell>
  );
}
