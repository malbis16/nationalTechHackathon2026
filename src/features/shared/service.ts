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
  "invalid_lot",
  "lot_not_found",
  "operator_not_found",
  "assignment_not_found",
  "invalid_transition",
  "lot_not_editable",
  "inspection_not_applicable",
  "destination_not_eligible",
  "confirmation_blocked",
  "review_not_acknowledged",
  "reason_required",
  "invalid_quantity",
  "invalid_operator_settings",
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
