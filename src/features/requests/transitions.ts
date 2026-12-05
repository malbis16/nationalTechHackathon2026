import type { ActorType, RequestStatus } from "@/types/domain";

/**
 * What can happen to an individual request, by whom and from which status (rules 4.C).
 * Only the operator's answer accepts a request; scheduling needs a prior acceptance;
 * the citizen may cancel until the request is completed (or closed by a rejection).
 */
export const REQUEST_ACTIONS = {
  submit: { from: ["draft"], to: "pending", actor: "user" },
  review: { from: ["pending"], to: "under_review", actor: "operator" },
  accept: { from: ["pending", "under_review"], to: "accepted", actor: "operator" },
  schedule: { from: ["accepted", "scheduled"], to: "scheduled", actor: "operator" },
  complete: { from: ["accepted", "scheduled"], to: "completed", actor: "operator" },
  reject: { from: ["pending", "under_review"], to: "rejected", actor: "operator" },
  cancel: { from: ["draft", "pending", "under_review", "accepted", "scheduled"], to: "cancelled", actor: "user" },
} as const satisfies Record<string, { from: readonly RequestStatus[]; to: RequestStatus; actor: ActorType }>;

export type RequestAction = keyof typeof REQUEST_ACTIONS;
export const REQUEST_ACTION_CODES = Object.keys(REQUEST_ACTIONS) as RequestAction[];

export const canPerform = (status: RequestStatus, action: RequestAction): boolean =>
  (REQUEST_ACTIONS[action].from as readonly RequestStatus[]).includes(status);

/** Statuses after which nothing else happens. */
export const FINAL_REQUEST_STATUSES: readonly RequestStatus[] = ["completed", "rejected", "cancelled"];
export const isActiveRequest = (status: RequestStatus) => !FINAL_REQUEST_STATUSES.includes(status);

/** The citizen-facing progress line: where a request is on its happy path. */
export const REQUEST_PROGRESS: readonly RequestStatus[] = ["pending", "accepted", "scheduled", "completed"];
