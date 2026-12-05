import type { Repository } from "@/lib/storage/repository";
import { DEFAULT_TIME_ZONE, toIsoDate } from "@/lib/utils/dates";

/**
 * Everything an application service needs from the outside world.
 * Injected so services stay testable and independent of React and localStorage.
 */
export type ServiceContext = {
  repository: Repository;
  now: () => Date;
  newId: () => string;
  timeZone: string;
};

export function createServiceContext(
  repository: Repository,
  overrides: Partial<Omit<ServiceContext, "repository">> = {},
): ServiceContext {
  return {
    repository,
    now: () => new Date(),
    newId: () => crypto.randomUUID(),
    timeZone: DEFAULT_TIME_ZONE,
    ...overrides,
  };
}

export const todayOf = (ctx: ServiceContext) => toIsoDate(ctx.now(), ctx.timeZone);
export const timestampOf = (ctx: ServiceContext) => ctx.now().toISOString();

/** Stable error codes; the UI translates them through the `errors` dictionary section. */
export const SERVICE_ERROR_CODES = [
  "invalid_data",
  "not_found",
  "invalid_transition",
  "reason_required",
  "invalid_quantity",
  "item_not_editable",
  "item_not_available",
  "mixed_batteries",
  "destination_not_compatible",
  "evidence_required",
] as const;
export type ServiceErrorCode = (typeof SERVICE_ERROR_CODES)[number];

export class ServiceError extends Error {
  constructor(
    readonly code: ServiceErrorCode,
    /** Extra machine-readable context, e.g. the blocking reason codes or invalid field paths. */
    readonly details: string[] = [],
  ) {
    super(details.length ? `${code}: ${details.join(", ")}` : code);
    this.name = "ServiceError";
  }
}

export function requireReason(reason: string): string {
  const trimmed = reason.trim();
  if (!trimmed) throw new ServiceError("reason_required");
  return trimmed;
}
