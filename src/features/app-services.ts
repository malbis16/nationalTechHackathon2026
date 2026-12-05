import * as allocation from "@/features/allocation/allocation.service";
import * as lots from "@/features/lots/lot.service";
import * as operators from "@/features/operators/operator.service";
import { createServiceContext, type ServiceContext } from "@/features/shared/service";
import * as tracking from "@/features/tracking/tracking.service";
import type { WorkspaceMode } from "@/data/workspaces";
import { getRepository, getWorkspaceMode } from "@/lib/storage";

type Bound<T> = {
  [K in keyof T]: T[K] extends (ctx: ServiceContext, ...args: infer A) => infer R ? (...args: A) => R : never;
};

function bind<T extends Record<string, unknown>>(ctx: ServiceContext, module: T): Bound<T> {
  return Object.fromEntries(
    Object.entries(module)
      .filter(([, value]) => typeof value === "function")
      .map(([name, fn]) => [name, (...args: unknown[]) => (fn as (...a: unknown[]) => unknown)(ctx, ...args)]),
  ) as Bound<T>;
}

/** Application services bound to a context, ready to be called from the UI. */
export function createServices(ctx: ServiceContext) {
  return {
    lots: bind(ctx, lots),
    operators: bind(ctx, operators),
    allocation: bind(ctx, allocation),
    tracking: bind(ctx, tracking),
  };
}

export type Services = ReturnType<typeof createServices>;

const instances: Partial<Record<WorkspaceMode, Services>> = {};

/** Services of the active workspace (own or simulated data). Client Components only. */
export function getServices(): Services {
  const mode = getWorkspaceMode();
  // Never cache on the server: the store would be shared across requests.
  if (typeof window === "undefined") return createServices(createServiceContext(getRepository(mode)));
  instances[mode] ??= createServices(createServiceContext(getRepository(mode)));
  return instances[mode];
}
