import { AppShell } from "@/components/layout/app-shell";

/** Earlier WasteFlow screens (waste, requests, admin…), kept with their own shell. */
export default function LegacyLayout({ children }: { children: React.ReactNode }) {
  return <AppShell>{children}</AppShell>;
}
