import { Building2, History, LayoutDashboard, Package, Route, type LucideIcon } from "lucide-react";
import type { Dictionary } from "@/lib/i18n/dictionaries";

export type NavKey = keyof Pick<
  Dictionary["nav"],
  "dashboard" | "lots" | "operators" | "allocation" | "tracking"
>;

export const navItems: { key: NavKey; href: string; icon: LucideIcon }[] = [
  { key: "dashboard", href: "/dashboard", icon: LayoutDashboard },
  { key: "lots", href: "/lots", icon: Package },
  { key: "operators", href: "/operators", icon: Building2 },
  { key: "allocation", href: "/allocation", icon: Route },
  { key: "tracking", href: "/tracking", icon: History },
];
