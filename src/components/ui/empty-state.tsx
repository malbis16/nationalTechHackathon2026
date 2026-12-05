import type { LucideIcon } from "lucide-react";

export function EmptyState({ icon: Icon, message }: { icon: LucideIcon; message: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-border bg-surface px-6 py-16 text-center">
      <Icon className="size-8 text-muted" aria-hidden />
      <p className="max-w-sm text-sm text-muted">{message}</p>
    </div>
  );
}
