import { emptyData, type RepositoryData } from "@/lib/storage/collections";
import { buildDemoDataset } from "./demo-dataset";
import { demoOperators } from "./demo-operators";
import { ownHousehold } from "./demo-users";

/**
 * Two independent data spaces:
 * - `own`: the person's own household. Starts with no waste; destinations are the demo
 *   operators until verified real ones are loaded (always labelled as demo).
 * - `simulated`: several demo households with a generated history, for presentations.
 */
export const WORKSPACE_MODES = ["own", "simulated"] as const;
export type WorkspaceMode = (typeof WORKSPACE_MODES)[number];
export const DEFAULT_WORKSPACE: WorkspaceMode = "own";

/** Household each workspace starts acting as. */
export const DEFAULT_HOUSEHOLD: Record<WorkspaceMode, string> = { own: "me", simulated: "demo-user-ana" };

export function isWorkspaceMode(value: unknown): value is WorkspaceMode {
  return typeof value === "string" && (WORKSPACE_MODES as readonly string[]).includes(value);
}

export async function buildOwnWorkspace(now: Date): Promise<RepositoryData> {
  return { ...emptyData(), users: [ownHousehold(now)], operators: structuredClone(demoOperators) };
}

export const WORKSPACE_SEEDS: Record<WorkspaceMode, (now: Date) => Promise<RepositoryData>> = {
  own: buildOwnWorkspace,
  simulated: buildDemoDataset,
};
