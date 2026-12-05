"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useState, type ReactNode } from "react";
import { FlaskConical, Menu, Recycle, X } from "lucide-react";
import { useI18n } from "@/lib/i18n/client";
import { useWorkspace } from "@/hooks/use-workspace";
import { LanguageSwitcher } from "./language-switcher";
import { SimulatedBanner } from "./simulated-banner";
import { navItems } from "./nav-items";

function Brand() {
  const { locale, t } = useI18n();
  return (
    <Link href={`/${locale}/dashboard`} className="flex items-center gap-2.5">
      <span className="flex size-9 items-center justify-center rounded-xl bg-brand-700 text-sand">
        <Recycle className="size-5" aria-hidden />
      </span>
      <span className="text-lg font-semibold tracking-tight">{t.app.name}</span>
    </Link>
  );
}

/** Reads the path inside Suspense (request-time data on dynamic routes); no highlight until known. */
function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <Suspense fallback={<NavLinkList pathname="" onNavigate={onNavigate} />}>
      <CurrentPathNavLinks onNavigate={onNavigate} />
    </Suspense>
  );
}

function CurrentPathNavLinks({ onNavigate }: { onNavigate?: () => void }) {
  return <NavLinkList pathname={usePathname()} onNavigate={onNavigate} />;
}

function NavLinkList({ pathname, onNavigate }: { pathname: string; onNavigate?: () => void }) {
  const { locale, t } = useI18n();

  return (
    <nav aria-label={t.nav.label}>
      <ul className="flex flex-col gap-1">
        {navItems.map(({ key, href, icon: Icon }) => {
          const target = `/${locale}${href}`;
          const active = pathname === target || pathname.startsWith(`${target}/`);
          return (
            <li key={key}>
              <Link
                href={target}
                onClick={onNavigate}
                aria-current={active ? "page" : undefined}
                className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  active
                    ? "bg-brand-50 text-brand-700"
                    : "text-muted hover:bg-canvas hover:text-ink"
                }`}
              >
                <Icon className="size-4.5" aria-hidden />
                {t.nav[key]}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function DemoNotice() {
  const { t } = useI18n();
  const { mode } = useWorkspace();
  return (
    <p className="flex items-start gap-2 rounded-lg border-l-2 border-accent bg-accent-soft px-3 py-2 text-xs text-ink">
      <FlaskConical className="mt-0.5 size-3.5 shrink-0 text-accent" aria-hidden />
      {mode === "simulated" ? t.workspace.noticeSimulated : t.workspace.noticeOwn}
    </p>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);

  return (
    <div className="min-h-dvh lg:pl-64">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 hidden w-64 flex-col gap-6 border-r border-border bg-surface p-5 lg:flex">
        <Brand />
        <NavLinks />
        <div className="mt-auto flex flex-col gap-4">
          <DemoNotice />
          <LanguageSwitcher />
        </div>
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-border bg-surface/95 px-4 py-3 backdrop-blur lg:hidden">
        <Brand />
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label={t.nav.openMenu}
          aria-expanded={open}
          aria-controls="mobile-nav"
          className="rounded-lg p-2 text-muted hover:bg-canvas hover:text-ink"
        >
          <Menu className="size-5" aria-hidden />
        </button>
      </header>

      {/* Mobile drawer */}
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button
            type="button"
            aria-label={t.nav.closeMenu}
            onClick={() => setOpen(false)}
            className="absolute inset-0 bg-night/40"
          />
          <div
            id="mobile-nav"
            className="absolute inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col gap-6 bg-surface p-5 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <Brand />
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label={t.nav.closeMenu}
                className="rounded-lg p-2 text-muted hover:bg-canvas hover:text-ink"
              >
                <X className="size-5" aria-hidden />
              </button>
            </div>
            <NavLinks onNavigate={() => setOpen(false)} />
            <div className="mt-auto flex flex-col gap-4">
              <DemoNotice />
              <LanguageSwitcher />
            </div>
          </div>
        </div>
      )}

      <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:px-8 lg:py-10">
        <SimulatedBanner />
        {children}
      </main>
    </div>
  );
}
