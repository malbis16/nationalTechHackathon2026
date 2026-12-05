"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Languages } from "lucide-react";
import { locales, switchLocalePath } from "@/lib/i18n/config";
import { useI18n } from "@/lib/i18n/client";

export function LanguageSwitcher() {
  const pathname = usePathname();
  const { locale, t } = useI18n();

  return (
    <div className="flex items-center gap-2" role="group" aria-label={t.language.label}>
      <Languages className="size-4 text-muted" aria-hidden />
      <div className="flex rounded-lg border border-border bg-surface p-0.5 text-xs font-medium">
        {locales.map((code) => {
          const active = code === locale;
          return (
            <Link
              key={code}
              href={switchLocalePath(pathname, code)}
              hrefLang={code}
              aria-current={active ? "true" : undefined}
              title={t.language[code]}
              className={`rounded-md px-2.5 py-1 uppercase transition-colors ${
                active ? "bg-brand-600 text-white" : "text-muted hover:text-ink"
              }`}
            >
              {code}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
