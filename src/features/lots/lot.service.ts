import { evaluateAndPropose } from "@/features/allocation/allocation.service";
import { closeOpenAssignments } from "@/features/allocation/assignment-store";
import { requireReason, ServiceError, timestampOf, type ServiceContext } from "@/features/shared/service";
import type { DataSource, HumanInspectionStatus, Lot, LotInput, LotType } from "@/types";
import { lotInputSchema } from "./lot.schema";
import { applyLotChange, canTransition, isOpen, requireLot } from "./lot-status";

function parseInput(input: LotInput) {
  const result = lotInputSchema.safeParse(input);
  if (!result.success) {
    throw new ServiceError(
      "invalid_lot",
      result.error.issues.map((issue) => issue.path.join(".") || "lot"),
    );
  }
  return result.data;
}

/** Food must always be inspected by a person; organic waste does not need it. */
const initialInspection = (type: LotType): HumanInspectionStatus =>
  type === "food_surplus" ? "pending" : "not_required";

export async function listLots(ctx: ServiceContext): Promise<Lot[]> {
  const lots = await ctx.repository.getLots();
  return lots.toSorted((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export const getLot = requireLot;

/**
 * Registers a lot (rule 7.1 validated by Zod). AI-extracted data must be confirmed
 * by the user before reaching this point; `source` records where it came from.
 */
export async function registerLot(
  ctx: ServiceContext,
  input: LotInput,
  source: DataSource = "manual",
): Promise<Lot> {
  const data = parseInput(input);
  const timestamp = timestampOf(ctx);
  const lot: Lot = {
    ...data,
    id: ctx.newId(),
    status: "draft",
    humanInspection: initialInspection(data.type),
    source,
    createdAt: timestamp,
    updatedAt: timestamp,
  };
  await ctx.repository.saveLot(lot);
  await ctx.repository.saveEvent({
    id: ctx.newId(),
    lotId: lot.id,
    previousStatus: null,
    newStatus: "draft",
    action: "registered",
    note: "",
    createdAt: timestamp,
  });
  return lot;
}

/**
 * Edits a lot before it is assigned. Any edit invalidates the previous evaluation and,
 * for food, the previous inspection: the lot goes back to draft.
 */
export async function updateLot(ctx: ServiceContext, lotId: string, input: LotInput): Promise<Lot> {
  const lot = await requireLot(ctx, lotId);
  if (!isOpen(lot.status)) throw new ServiceError("lot_not_editable", [lot.status]);
  const data = parseInput(input);
  await closeOpenAssignments(ctx, lot.id);
  return applyLotChange(ctx, lot, "draft", "edited", {
    patch: { ...data, humanInspection: initialInspection(data.type) },
  });
}

/**
 * Records the result of the mandatory human inspection for food lots.
 * The lot is then (re-)evaluated, so a draft moves forward and a proposal reflects the result.
 */
export async function recordInspection(
  ctx: ServiceContext,
  lotId: string,
  result: Extract<HumanInspectionStatus, "approved" | "rejected">,
  note = "",
): Promise<Lot> {
  const lot = await requireLot(ctx, lotId);
  if (lot.type !== "food_surplus") throw new ServiceError("inspection_not_applicable");
  if (!isOpen(lot.status)) throw new ServiceError("lot_not_editable", [lot.status]);

  const updated = await applyLotChange(ctx, lot, lot.status, "inspection_recorded", {
    note: note || result,
    patch: { humanInspection: result },
  });
  // Always (re-)evaluate, drafts included: the inspection changes eligibility and score,
  // and the user expects the lot to move forward after deciding on it.
  return (await evaluateAndPropose(ctx, updated.id)).lot;
}

/** Cancels a lot that has not been received yet, releasing any reserved capacity. */
export async function cancelLot(ctx: ServiceContext, lotId: string, reason: string): Promise<Lot> {
  const text = requireReason(reason);
  const lot = await requireLot(ctx, lotId);
  // Validate before touching assignments, so a refused cancellation changes nothing.
  if (!canTransition(lot.status, "cancelled")) {
    throw new ServiceError("invalid_transition", [lot.status, "cancelled"]);
  }
  await closeOpenAssignments(ctx, lot.id, { reason: text });
  return applyLotChange(ctx, lot, "cancelled", "cancelled", { note: text });
}
