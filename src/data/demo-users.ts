import type { User } from "@/types";

/** The single household of the user's own workspace. */
export function ownHousehold(now: Date): User {
  return { id: "me", name: "Mi hogar", neighborhood: "centro", isDemo: false, createdAt: now.toISOString() };
}

/**
 * Fictitious households for presentations. Five live in the same neighborhood so the
 * neighborhood grouping scenario has distinct participants (rule D.2).
 */
export function demoHouseholds(createdAt: string): User[] {
  const household = (id: string, name: string, neighborhood: User["neighborhood"]): User => ({
    id,
    name,
    neighborhood,
    isDemo: true,
    createdAt,
  });
  return [
    household("demo-user-ana", "Hogar de Ana", "urbari"),
    household("demo-user-luis", "Hogar de Luis", "urbari"),
    household("demo-user-carla", "Hogar de Carla", "urbari"),
    household("demo-user-jorge", "Hogar de Jorge", "urbari"),
    household("demo-user-rosa", "Hogar de Rosa", "urbari"),
    household("demo-user-marco", "Hogar de Marco", "plan_3000"),
  ];
}
