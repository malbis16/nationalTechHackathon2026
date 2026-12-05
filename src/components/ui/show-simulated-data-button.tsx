"use client";

import { useState } from "react";
import { FlaskConical } from "lucide-react";
import { useWorkspace } from "@/hooks/use-workspace";
import { useI18n } from "@/lib/i18n/client";
import { Button } from "./button";

/**
 * Shortcut to the simulated dataset, for empty screens while using one's own data.
 * Renders nothing when simulated data is already shown.
 */
export function ShowSimulatedDataButton({ variant = "secondary" }: { variant?: "primary" | "secondary" }) {
  const { t } = useI18n();
  const { mode, setMode } = useWorkspace();
  const [busy, setBusy] = useState(false);
  if (mode !== "own") return null;

  return (
    <Button
      variant={variant}
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        try {
          await setMode("simulated");
        } finally {
          setBusy(false);
        }
      }}
    >
      <FlaskConical className="size-4" aria-hidden />
      {busy ? t.workspace.switching : t.workspace.show}
    </Button>
  );
}
