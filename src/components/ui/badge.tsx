import type { ReactNode } from "react";
import { cn } from "@/lib/utils/cn";

export type BadgeTone = "neutral" | "info" | "brand" | "strong" | "dark" | "warning" | "hazard";

const TONES: Record<BadgeTone, { box: string; dot: string }> = {
  neutral: { box: "border-border bg-surface text-muted", dot: "bg-muted/50" },
  info: { box: "border-brand-100 bg-brand-50 text-brand-700", dot: "bg-brand-500" },
  brand: { box: "border-brand-100 bg-brand-100 text-brand-700", dot: "bg-brand-600" },
  strong: { box: "border-brand-600 bg-brand-600 text-white", dot: "bg-brand-100" },
  dark: { box: "border-brand-700 bg-brand-700 text-lime", dot: "bg-brand-500" },
  warning: { box: "border-accent/40 bg-accent-soft text-ink", dot: "bg-accent" },
  /** Only for hazardous waste (swollen or leaking batteries and the like). */
  hazard: { box: "border-hazard-ink/30 bg-hazard text-hazard-ink font-semibold", dot: "bg-hazard-ink" },
};

/** Status pill. Color is always paired with text, never used alone to convey meaning. */
export function Badge({ tone = "neutral", children, className }: { tone?: BadgeTone; children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-medium",
        TONES[tone].box,
        className,
      )}
    >
      <span className={cn("size-1.5 rounded-full", TONES[tone].dot)} aria-hidden />
      {children}
    </span>
  );
}
