"use client";

import { useEffect, useRef, useState } from "react";
import { Check } from "lucide-react";
import { ErrorBanner } from "@/components/ui/async-state";

/**
 * Runs service actions from a screen: one at a time (`busy` holds the running key),
 * shows the success notice or the service error (with its reason codes), and reloads.
 * Actions are usually far down the page, so the outcome is scrolled into view.
 */
export function useActionRunner(reload: () => void) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const feedbackRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (notice || error !== null) feedbackRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [notice, error]);

  async function run<T>(key: string, action: () => Promise<T>, success?: string | ((result: T) => string)) {
    setBusy(key);
    setError(null);
    setNotice(null);
    try {
      const result = await action();
      if (success) setNotice(typeof success === "function" ? success(result) : success);
      reload();
    } catch (e) {
      setError(e);
    } finally {
      setBusy(null);
    }
  }

  const feedback = (
    <div ref={feedbackRef} className="flex flex-col gap-3 empty:hidden">
      {notice && (
        <p role="status" className="flex items-center gap-2 rounded-lg bg-brand-50 px-4 py-3 text-sm text-brand-700">
          <Check className="size-4 shrink-0" aria-hidden />
          {notice}
        </p>
      )}
      {error !== null && <ErrorBanner error={error} />}
    </div>
  );

  return { busy, run, feedback };
}
