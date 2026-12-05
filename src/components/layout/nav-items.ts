import {
  ClipboardList,
  LayoutDashboard,
  MapPinned,
  PackageOpen,
  ShieldCheck,
  UsersRound,
  type LucideIcon,
} from "lucide-react";
import type { Dictionary } from "@/lib/i18n/dictionaries";

export type NavKey = keyof Pick<
  Dictionary["nav"],
  "dashboard" | "waste" | "destinations" | "requests" | "community" | "admin"
>;

export const navItems: { key: NavKey; href: string; icon: LucideIcon }[] = [
  { key: "dashboard", href: "/dashboard", icon: LayoutDashboard },
  { key: "waste", href: "/waste", icon: PackageOpen },
  { key: "destinations", href: "/destinations", icon: MapPinned },
  { key: "requests", href: "/requests", icon: ClipboardList },
  { key: "community", href: "/community", icon: UsersRound },
  { key: "admin", href: "/admin", icon: ShieldCheck },
];
