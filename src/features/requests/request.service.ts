import { evaluateOperator } from "@/features/matching/evaluate";
import { outcomeOf } from "@/features/matching/checks";
import { ServiceError, timestampOf, todayOf, type ServiceContext } from "@/features/shared/service";
import type {
  ActorType,
  CollectionRequest,
  DeliveryMode,
  HistoryEvent,
  Neighborhood,
  Operator,
  WasteItem,
  WasteItemStatus,
} from "@/types";
import { canPerform, REQUEST_ACTIONS, type RequestAction } from "./transitions";

export type NewRequestInput = {
  wasteItemIds: string[];
  requestType: DeliveryMode;
  operatorId: string;
  neighborhood: Neighborhood;
  address?: string;
  preferredDate?: string;
  preferredTimeSlot?: string;
  notes?: string;
};

export type RequestDetail = {
  request: CollectionRequest;
  items: WasteItem[];
  operator?: Operator;
  /** Oldest first. */
  events: HistoryEvent[];
};

const clean = (value?: string) => value?.trim() || undefined;

async function requireRequest(ctx: ServiceContext, requestId: string): Promise<CollectionRequest> {
  const request = (await ctx.repository.list("requests")).find((r) => r.id === requestId);
  if (!request) throw new ServiceError("not_found", ["request", requestId]);
  return request;
}

async function setItemsStatus(ctx: ServiceContext, itemIds: readonly string[], status: WasteItemStatus) {
  const now = timestampOf(ctx);
  for (const item of await ctx.repository.list("wasteItems")) {
    if (itemIds.includes(item.id)) await ctx.repository.save("wasteItems", { ...item, status, updatedAt: now });
  }
}

async function record(
  ctx: ServiceContext,
  request: CollectionRequest,
  action: RequestAction,
  previousStatus: CollectionRequest["status"] | undefined,
  note: string,
  actorType: ActorType,
) {
  await ctx.repository.save("events", {
    id: ctx.newId(),
    subjectType: "request",
    subjectId: request.id,
    action,
    previousStatus,
    newStatus: request.status,
    note,
    actorType,
    createdAt: timestampOf(ctx),
  });
}

/** Applies one status change, with its history entry. */
async function transition(
  ctx: ServiceContext,
  requestId: string,
  action: RequestAction,
  changes: Partial<CollectionRequest> = {},
  note = "",
): Promise<CollectionRequest> {
  const request = await requireRequest(ctx, requestId);
  if (!canPerform(request.status, action)) throw new ServiceError("invalid_transition", [request.status, action]);
  const { to, actor } = REQUEST_ACTIONS[action];
  const updated: CollectionRequest = { ...request, ...changes, status: to, updatedAt: timestampOf(ctx) };
  await ctx.repository.save("requests", updated);
  await record(ctx, updated, action, request.status, note, actor);
  return updated;
}

/**
 * Sends a request (rules 4.C and 4.E): the citizen's own available items, never batteries
 * mixed with other waste, to a destination the rules do not rule out. It stays pending:
 * sending is not a confirmation.
 */
export async function createRequest(ctx: ServiceContext, userId: string, input: NewRequestInput): Promise<CollectionRequest> {
  const ids = [...new Set(input.wasteItemIds)];
  if (ids.length === 0) throw new ServiceError("invalid_data", ["wasteItemIds"]);
  const preferredDate = clean(input.preferredDate);
  if (preferredDate && (!/^\d{4}-\d{2}-\d{2}$/.test(preferredDate) || preferredDate < todayOf(ctx))) {
    throw new ServiceError("invalid_data", ["preferredDate"]);
  }

  const [allItems, operators] = await Promise.all([ctx.repository.list("wasteItems"), ctx.repository.list("operators")]);
  const items = ids.map((id) => {
    const item = allItems.find((i) => i.id === id && i.userId === userId);
    if (!item) throw new ServiceError("not_found", ["wasteItem", id]);
    if (item.status !== "available") throw new ServiceError("item_not_available", [item.name]);
    return item;
  });

  const batteries = items.filter((item) => item.category === "batteries");
  if (batteries.length > 0 && batteries.length < items.length) throw new ServiceError("mixed_batteries");

  const operator = operators.find((op) => op.id === input.operatorId);
  if (!operator) throw new ServiceError("not_found", ["operator", input.operatorId]);
  const evaluation = evaluateOperator(operator, items, { mode: input.requestType, neighborhood: input.neighborhood });
  if (evaluation.level === "not_compatible") {
    throw new ServiceError(
      "destination_not_compatible",
      [...new Set(evaluation.checks.filter((c) => outcomeOf(c) === "fail").map((c) => c.code))],
    );
  }

  const now = timestampOf(ctx);
  const request: CollectionRequest = {
    id: ctx.newId(),
    userId,
    wasteItemIds: ids,
    requestType: input.requestType,
    operatorId: operator.id,
    neighborhood: input.neighborhood,
    address: input.requestType === "pickup" ? clean(input.address) : undefined,
    preferredDate,
    preferredTimeSlot: clean(input.preferredTimeSlot),
    notes: clean(input.notes),
    status: "pending",
    confirmationType: "awaiting_operator",
    createdAt: now,
    updatedAt: now,
  };
  for (const key of Object.keys(request) as (keyof CollectionRequest)[]) {
    if (request[key] === undefined) delete request[key];
  }
  await ctx.repository.save("requests", request);
  await setItemsStatus(ctx, ids, "reserved");
  await record(ctx, request, "submit", "draft", "", "user");
  return request;
}

/** A household's requests, most recent first. */
export async function listRequests(ctx: ServiceContext, userId: string): Promise<CollectionRequest[]> {
  return (await ctx.repository.list("requests"))
    .filter((r) => r.userId === userId)
    .toSorted((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id));
}

/** Every request, most recently changed first (administration). */
export async function listAllRequests(ctx: ServiceContext): Promise<CollectionRequest[]> {
  return (await ctx.repository.list("requests")).toSorted(
    (a, b) => b.updatedAt.localeCompare(a.updatedAt) || b.id.localeCompare(a.id),
  );
}

export async function getRequestDetail(ctx: ServiceContext, requestId: string): Promise<RequestDetail> {
  const request = await requireRequest(ctx, requestId);
  const [items, operators, events] = await Promise.all([
    ctx.repository.list("wasteItems"),
    ctx.repository.list("operators"),
    ctx.repository.list("events"),
  ]);
  return {
    request,
    items: request.wasteItemIds.flatMap((id) => items.filter((i) => i.id === id)),
    operator: operators.find((op) => op.id === request.operatorId),
    events: events
      .filter((e) => e.subjectType === "request" && e.subjectId === request.id)
      .toSorted((a, b) => a.createdAt.localeCompare(b.createdAt)),
  };
}

/** The citizen withdraws the request; the items become available again. */
export async function cancelRequest(ctx: ServiceContext, requestId: string, reason = "") {
  const request = await transition(ctx, requestId, "cancel", { confirmationType: "not_sent" }, reason.trim());
  await setItemsStatus(ctx, request.wasteItemIds, "available");
  return request;
}

export async function reviewRequest(ctx: ServiceContext, requestId: string) {
  return transition(ctx, requestId, "review");
}

/** Only an operator's answer accepts a request. A demo operator's answer is a simulated one. */
export async function acceptRequest(ctx: ServiceContext, requestId: string, note = "") {
  const { operatorId } = await requireRequest(ctx, requestId);
  const operator = (await ctx.repository.list("operators")).find((op) => op.id === operatorId);
  const confirmationType = operator?.isDemo === false ? "operator_confirmed" : "demo";
  return transition(ctx, requestId, "accept", { confirmationType }, note.trim());
}

export async function scheduleRequest(ctx: ServiceContext, requestId: string, scheduledFor: string, note = "") {
  if (Number.isNaN(Date.parse(scheduledFor))) throw new ServiceError("invalid_data", ["scheduledFor"]);
  return transition(ctx, requestId, "schedule", { scheduledFor: new Date(scheduledFor).toISOString() }, note.trim());
}

/** Needs a record of the reception; it does not certify recycling or disposal. */
export async function completeRequest(ctx: ServiceContext, requestId: string, receipt: string) {
  if (!receipt.trim()) throw new ServiceError("evidence_required");
  const request = await transition(ctx, requestId, "complete", {}, receipt.trim());
  await setItemsStatus(ctx, request.wasteItemIds, "delivered");
  return request;
}

/** The reason is stored when the operator gives one; the items become available again. */
export async function rejectRequest(ctx: ServiceContext, requestId: string, reason = "") {
  const trimmed = reason.trim();
  const request = await transition(ctx, requestId, "reject", trimmed ? { rejectionReason: trimmed } : {}, trimmed);
  await setItemsStatus(ctx, request.wasteItemIds, "available");
  return request;
}
