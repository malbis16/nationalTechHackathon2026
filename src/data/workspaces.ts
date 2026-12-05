import type { RepositoryData } from "@/lib/storage/memory-repository";
import { buildDemoDataset } from "./demo-dataset";
import { demoOperators } from "./demo-operators";

/**
 * Two independent data spaces:
 * - `own`: the user's own lots. Starts with no lots and the demo operators at zero load
 *   (operators are always fictitious in the MVP, section 3.1).
 * - `simulated`: a full generated history for presentations. Always fictitious.
 */
export const WORKSPACE_MODES = ["own", "simulated"] as const;
export type WorkspaceMode = (typeof WORKSPACE_MODES)[number];
export const DEFAULT_WORKSPACE: WorkspaceMode = "own";

export function isWorkspaceMode(value: unknown): value is WorkspaceMode {
  return typeof value === "string" && (WORKSPACE_MODES as readonly string[]).includes(value);
}

export async function buildOwnWorkspace(): Promise<RepositoryData> {
  return {
    lots: [],
    operators: demoOperators.map((op) => ({ ...op, committedKg: 0 })),
    assignments: [],
    events: [],
  };
}

export const WORKSPACE_SEEDS: Record<WorkspaceMode, (now: Date) => Promise<RepositoryData>> = {
  own: buildOwnWorkspace,
  simulated: buildDemoDataset,
};
