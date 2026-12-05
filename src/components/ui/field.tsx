import type { ReactNode } from "react";
import { cn } from "@/lib/utils/cn";

export const controlClasses = (invalid?: boolean) =>
  cn(
    "block w-full rounded-lg border bg-surface px-3 py-2 text-sm text-ink placeholder:text-muted/70",
    "disabled:cursor-not-allowed disabled:bg-canvas disabled:text-muted",
    invalid ? "border-accent" : "border-border",
  );

/** Label + control + hint + error, wired for screen readers through `id`. */
export function Field({
  id,
  label,
  hint,
  error,
  children,
  className,
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      {children}
      {error ? (
        <p id={`${id}-error`} className="text-xs font-medium text-ink">
          <span className="mr-1 inline-block size-1.5 rounded-full bg-accent align-middle" aria-hidden />
          {error}
        </p>
      ) : (
        hint && (
          <p id={`${id}-hint`} className="text-xs text-muted">
            {hint}
          </p>
        )
      )}
    </div>
  );
}

/** aria attributes linking a control to its hint or error message. */
export function describedBy(id: string, { error, hint }: { error?: string; hint?: string }) {
  return {
    "aria-invalid": error ? true : undefined,
    "aria-describedby": error ? `${id}-error` : hint ? `${id}-hint` : undefined,
  } as const;
}
