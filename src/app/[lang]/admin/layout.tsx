import { AdminShell } from "@/components/layout/admin-shell";
import { requirePageRole } from "@/server/auth/guards";

/*
 * Admin-only shell. Blocks on the session read so anonymous visitors (→ /login) and students
 * (→ / → /inicio) get a real HTTP redirect. Every admin page/handler re-checks the role itself.
 */
export const instant = false;

export default async function AdminLayout({ children }: LayoutProps<"/[lang]/admin">) {
  const { user } = await requirePageRole("admin");
  return (
    <AdminShell user={{ name: user.name, email: user.email, role: "admin", isGuest: !!(user as { isGuest?: boolean }).isGuest }}>
      {children}
    </AdminShell>
  );
}
