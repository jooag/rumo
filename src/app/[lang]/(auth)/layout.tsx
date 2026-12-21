import { AuthBrandPanel } from "@/components/layout/auth-brand-panel";
import { LocaleToggle } from "@/components/layout/locale-switcher";
import { Logo } from "@/components/layout/logo";
import { ThemeToggle } from "@/components/layout/theme-toggle";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-dvh lg:block">
        <AuthBrandPanel />
      </aside>
      <div className="relative flex flex-col">
        {/* Soft brand wash behind the form on mobile */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-72 bg-[radial-gradient(60%_100%_at_50%_0%,color-mix(in_oklch,var(--focus)_14%,transparent),transparent)] lg:hidden"
        />
        <header className="flex items-center justify-between p-4 sm:p-6">
          <Logo href={null} className="lg:invisible" />
          <div className="flex items-center gap-1">
            <LocaleToggle />
            <ThemeToggle />
          </div>
        </header>
        <main className="flex flex-1 items-center justify-center px-4 pb-12 sm:px-6">
          <div className="w-full max-w-sm">{children}</div>
        </main>
      </div>
    </div>
  );
}
