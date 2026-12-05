"use client";

import { useState } from "react";
import { FlaskConical } from "lucide-react";
import { useI18n } from "@/lib/i18n/client";
import { cn } from "@/lib/utils/cn";
import { AdminOperators } from "./admin-operators";
import { AdminRequests } from "./admin-requests";

const TABS = ["requests", "operators"] as const;

export function AdminView() {
  const { t } = useI18n();
  const [tab, setTab] = useState<(typeof TABS)[number]>("requests");
  return (
    <div className="flex flex-col gap-5">
      <p className="flex items-start gap-2 rounded-lg border-l-2 border-accent bg-accent-soft px-4 py-3 text-sm">
        <FlaskConical className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden />
        {t.admin.notice}
      </p>
      <div role="tablist" aria-label={t.pages.admin.title} className="flex gap-1 border-b border-border">
        {TABS.map((key) => (
          <button
            key={key}
            type="button"
            role="tab"
            id={`tab-${key}`}
            aria-selected={tab === key}
            aria-controls={`panel-${key}`}
            onClick={() => setTab(key)}
            className={cn(
              "-mb-px border-b-2 px-4 py-2 text-sm font-medium transition-colors",
              tab === key ? "border-brand-600 text-brand-700" : "border-transparent text-muted hover:text-ink",
            )}
          >
            {t.admin.tabs[key]}
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
        {tab === "requests" ? <AdminRequests /> : <AdminOperators />}
      </div>
    </div>
  );
}
