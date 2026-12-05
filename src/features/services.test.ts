import { beforeEach, describe, expect, it, vi } from "vitest";
import { availableCapacityKg } from "@/features/operators/operator.schema";
import { createServiceContext, ServiceError, type ServiceErrorCode } from "@/features/shared/service";
import { createLocalStorageRepository, createMemoryStorage } from "@/lib/storage/local-storage-repository";
import type { LotInput } from "@/types";
import { createServices, type Services } from "./app-services";

// 15:00 UTC = 11:00 in Santa Cruz, on 2026-12-05.
const NOW = new Date("2026-12-05T15:00:00.000Z");
const SOLIDARIO = "demo-op-centro-solidario";
const COMPOSTERA = "demo-op-compostera-verde";

let services: Services;
let repository: ReturnType<typeof createLocalStorageRepository>;

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  repository = createLocalStorageRepository(createMemoryStorage(), { now: () => NOW });
  let seq = 0;
  services = createServices(
    createServiceContext(repository, { now: () => NOW, newId: () => `id-${++seq}` }),
  );
});

const fruit: LotInput = {
  type: "food_surplus",
  category: "fruits",
  quantity: 100,
  condition: "good",
  separation: "separated",
  expiryDate: "2026-12-08",
  expiryDateType: "best_before",
  reportedContamination: false,
  description: "Plátanos maduros",
  location: { zone: "centro", address: "Mercado Los Pozos" },
};

const scraps: LotInput = {
  ...fruit,
  type: "organic_waste",
  category: "vegetable_scraps",
  quantity: 200,
  condition: "damaged",
  expiryDate: null,
  expiryDateType: "none",
  location: { zone: "sur", address: "Mercado Abasto" },
};

async function expectError(promise: Promise<unknown>, code: ServiceErrorCode, detail?: string) {
  const error = await promise.then(
    () => null,
    (e: unknown) => e,
  );
  expect(error).toBeInstanceOf(ServiceError);
  expect((error as ServiceError).code).toBe(code);
  if (detail) expect((error as ServiceError).details).toContain(detail);
}

/** Assignments of one lot only: the store also holds the generated demo history. */
const assignmentsOf = async (lotId: string) =>
  (await repository.getAssignments()).filter((a) => a.lotId === lotId);
const operator = async (id: string) => (await repository.getOperators()).find((op) => op.id === id)!;
const historyActions = async (lotId: string) =>
  (await services.tracking.getLotHistory(lotId)).events.map((e) => `${e.action}:${e.newStatus}`);

describe("lot registration and editing", () => {
  it("registers a valid lot as draft with an event, inspection pending for food", async () => {
    const lot = await services.lots.registerLot(fruit);
    expect(lot).toMatchObject({ status: "draft", humanInspection: "pending", source: "manual", unit: "kg" });
    expect(await historyActions(lot.id)).toEqual(["registered:draft"]);
  });

  it("does not require inspection for organic waste and records the data source", async () => {
    const lot = await services.lots.registerLot(scraps, "ai");
    expect(lot).toMatchObject({ humanInspection: "not_required", source: "ai" });
  });

  it("rejects invalid input with the failing fields", async () => {
    await expectError(services.lots.registerLot({ ...fruit, quantity: 0 }), "invalid_lot", "quantity");
  });

  it("recording the inspection of a draft evaluates it right away", async () => {
    const lot = await services.lots.registerLot(fruit);
    const inspected = await services.lots.recordInspection(lot.id, "approved");

    expect(inspected.status).toBe("proposed");
    expect(inspected.humanInspection).toBe("approved");
    expect(await historyActions(lot.id)).toEqual([
      "registered:draft",
      "inspection_recorded:draft",
      "evaluated:proposed",
    ]);
  });

  it("editing resets the evaluation and the inspection", async () => {
    const lot = await services.lots.registerLot(fruit);
    await services.allocation.evaluateAndPropose(lot.id);
    await services.lots.recordInspection(lot.id, "approved");

    const edited = await services.lots.updateLot(lot.id, { ...fruit, quantity: 80 });
    expect(edited).toMatchObject({ status: "draft", quantity: 80, humanInspection: "pending" });
    const assignments = await assignmentsOf(lot.id);
    expect(assignments.length).toBeGreaterThan(0);
    expect(assignments.every((a) => a.status === "cancelled")).toBe(true);
  });
});

describe("end-to-end food recovery flow (section 5)", () => {
  it("evaluates, inspects, confirms, receives and processes", async () => {
    const lot = await services.lots.registerLot(fruit);

    const { lot: evaluated, proposal } = await services.allocation.evaluateAndPropose(lot.id);
    expect(evaluated.status).toBe("proposed");
    expect(proposal).toMatchObject({ operatorId: SOLIDARIO, status: "proposed", assignedQuantityKg: null });
    // A proposal reserves nothing.
    expect((await operator(SOLIDARIO)).committedKg).toBe(150);

    // Food cannot be confirmed before the human inspection is approved.
    await expectError(
      services.allocation.confirmAssignment(lot.id, SOLIDARIO),
      "confirmation_blocked",
      "human_inspection_pending",
    );
    await services.lots.recordInspection(lot.id, "approved", "Revisado en mercado");

    const assignment = await services.allocation.confirmAssignment(lot.id, SOLIDARIO);
    expect(assignment).toMatchObject({ status: "confirmed", assignedQuantityKg: 100, recommendedQuantityKg: 100 });
    expect((await operator(SOLIDARIO)).committedKg).toBe(250);

    await services.tracking.recordReception(assignment.id, 100);
    const processed = await services.tracking.recordProcessing(assignment.id, 100);
    expect(processed).toMatchObject({
      status: "processed",
      recommendedQuantityKg: 100,
      assignedQuantityKg: 100,
      receivedQuantityKg: 100,
      processedQuantityKg: 100,
    });
    expect((await services.lots.getLot(lot.id)).status).toBe("processed");
    expect(await historyActions(lot.id)).toEqual([
      "registered:draft",
      "evaluated:proposed",
      "inspection_recorded:proposed",
      "evaluated:proposed",
      "assigned:assigned",
      "received:received",
      "processed:processed",
    ]);
  });

  it("a rejected inspection removes the food destination and re-evaluates", async () => {
    const lot = await services.lots.registerLot(fruit);
    await services.allocation.evaluateAndPropose(lot.id);
    await services.lots.recordInspection(lot.id, "rejected", "Fruta con hongos");

    const evaluation = await services.allocation.previewEvaluation(lot.id);
    expect(evaluation.routes.food_recovery.blockers).toContain("inspection_rejected");
    expect(evaluation.recommendation?.route).toBe("organic_recovery");
    const open = (await assignmentsOf(lot.id)).filter((a) => a.status === "proposed");
    expect(open.map((a) => a.operatorId)).toEqual([evaluation.recommendation?.operatorId]);
  });

  it("allows confirming an eligible destination other than the recommended one", async () => {
    const lot = await services.lots.registerLot(fruit);
    await services.allocation.evaluateAndPropose(lot.id);
    const assignment = await services.allocation.confirmAssignment(lot.id, COMPOSTERA);
    expect(assignment.operatorId).toBe(COMPOSTERA);
    const statuses = (await assignmentsOf(lot.id)).map((a) => `${a.operatorId}:${a.status}`);
    expect(statuses).toEqual([`${SOLIDARIO}:cancelled`, `${COMPOSTERA}:confirmed`]);
  });
});

describe("safety on confirmation", () => {
  it("refuses a blocked destination with its reasons", async () => {
    const lot = await services.lots.registerLot(scraps);
    await services.allocation.evaluateAndPropose(lot.id);
    await expectError(
      services.allocation.confirmAssignment(lot.id, SOLIDARIO),
      "destination_not_eligible",
      "not_food_surplus",
    );
  });

  it("re-checks capacity at confirmation time (scenario 5)", async () => {
    const lot = await services.lots.registerLot(scraps);
    await services.allocation.evaluateAndPropose(lot.id);
    // Capacity is taken after the evaluation.
    await services.operators.updateOperatorSettings(COMPOSTERA, { maxCapacityKg: 450 });
    await expectError(
      services.allocation.confirmAssignment(lot.id, COMPOSTERA),
      "destination_not_eligible",
      "insufficient_capacity",
    );
    expect((await operator(COMPOSTERA)).committedKg).toBe(400);
  });

  it("requires acknowledging the review of flagged lots", async () => {
    const lot = await services.lots.registerLot({ ...scraps, separation: "mixed", category: "mixed_organic", quantity: 40 });
    const { lot: evaluated, proposal } = await services.allocation.evaluateAndPropose(lot.id);
    expect(evaluated.status).toBe("pending_review");
    expect(proposal?.operatorId).toBe("demo-op-biotransformacion");

    await expectError(
      services.allocation.confirmAssignment(lot.id, proposal!.operatorId),
      "review_not_acknowledged",
    );
    const assignment = await services.allocation.confirmAssignment(lot.id, proposal!.operatorId, {
      reviewAcknowledged: true,
    });
    expect(assignment.status).toBe("confirmed");
  });

  it("leaves a lot without eligible destinations as evaluated, with no proposal", async () => {
    const lot = await services.lots.registerLot({ ...fruit, category: "dairy", expiryDateType: "use_by", expiryDate: "2026-12-01" });
    const { lot: evaluated, proposal } = await services.allocation.evaluateAndPropose(lot.id);
    expect(evaluated.status).toBe("evaluated");
    expect(proposal).toBeNull();
    await expectError(services.allocation.confirmAssignment(lot.id, SOLIDARIO), "invalid_transition");
  });
});

describe("rejections and cancellations", () => {
  it("the admin rejects a proposal, then the lot can be re-evaluated", async () => {
    const lot = await services.lots.registerLot(scraps);
    await services.allocation.evaluateAndPropose(lot.id);
    await expectError(services.allocation.rejectProposal(lot.id, "  "), "reason_required");

    const rejected = await services.allocation.rejectProposal(lot.id, "El generador prefiere esperar");
    expect(rejected.status).toBe("rejected");
    expect((await assignmentsOf(lot.id))[0]).toMatchObject({
      status: "rejected",
      rejectionReason: "El generador prefiere esperar",
    });
    expect((await services.allocation.evaluateAndPropose(lot.id)).lot.status).toBe("proposed");
  });

  it("scenario 9: the operator rejects the lot and its capacity is released", async () => {
    const lot = await services.lots.registerLot(scraps);
    await services.allocation.evaluateAndPropose(lot.id);
    const assignment = await services.allocation.confirmAssignment(lot.id, COMPOSTERA);
    expect((await operator(COMPOSTERA)).committedKg).toBe(600);

    const rejected = await services.tracking.recordOperatorRejection(assignment.id, "Sin personal esta semana");
    expect(rejected).toMatchObject({ status: "rejected", rejectionReason: "Sin personal esta semana" });
    expect((await operator(COMPOSTERA)).committedKg).toBe(400);
    expect((await services.lots.getLot(lot.id)).status).toBe("rejected");
  });

  it("cancelling an assigned lot releases its reservation", async () => {
    const lot = await services.lots.registerLot(scraps);
    await services.allocation.evaluateAndPropose(lot.id);
    await services.allocation.confirmAssignment(lot.id, COMPOSTERA);

    await services.lots.cancelLot(lot.id, "El generador lo retiró");
    expect((await operator(COMPOSTERA)).committedKg).toBe(400);
    expect((await assignmentsOf(lot.id))[0].status).toBe("cancelled");
  });

  it("a received lot cannot be cancelled or edited, and nothing changes", async () => {
    const lot = await services.lots.registerLot(scraps);
    await services.allocation.evaluateAndPropose(lot.id);
    const assignment = await services.allocation.confirmAssignment(lot.id, COMPOSTERA);
    await services.tracking.recordReception(assignment.id, 200);

    await expectError(services.lots.cancelLot(lot.id, "Tarde"), "invalid_transition");
    await expectError(services.lots.updateLot(lot.id, scraps), "lot_not_editable");
    expect((await assignmentsOf(lot.id))[0].status).toBe("received");
  });
});

describe("tracking quantities", () => {
  async function assignedScraps() {
    const lot = await services.lots.registerLot(scraps);
    await services.allocation.evaluateAndPropose(lot.id);
    return services.allocation.confirmAssignment(lot.id, COMPOSTERA);
  }

  it("scenario 10: partial reception and processing keep every quantity separate", async () => {
    const assignment = await assignedScraps();
    await services.tracking.recordReception(assignment.id, 180, "Faltaron 20 kg");
    // The undelivered 20 kg are released from the operator's reservation.
    expect(availableCapacityKg(await operator(COMPOSTERA))).toBe(420);

    const processed = await services.tracking.recordProcessing(assignment.id, 150, "Parte no apta");
    expect(processed).toMatchObject({
      recommendedQuantityKg: 200,
      assignedQuantityKg: 200,
      receivedQuantityKg: 180,
      processedQuantityKg: 150,
    });
  });

  it.each([0, -1, 201, Number.NaN])("rejects a received quantity of %s", async (kg) => {
    const assignment = await assignedScraps();
    await expectError(services.tracking.recordReception(assignment.id, kg), "invalid_quantity");
  });

  it("cannot process more than was received, nor before reception", async () => {
    const assignment = await assignedScraps();
    await expectError(services.tracking.recordProcessing(assignment.id, 10), "invalid_transition");
    await services.tracking.recordReception(assignment.id, 100);
    await expectError(services.tracking.recordProcessing(assignment.id, 101), "invalid_quantity");
  });
});

describe("operator settings", () => {
  it("updates capacity and availability", async () => {
    const updated = await services.operators.updateOperatorSettings(COMPOSTERA, {
      maxCapacityKg: 2000,
      availability: "unavailable",
    });
    expect(updated).toMatchObject({ maxCapacityKg: 2000, availability: "unavailable", committedKg: 400 });
  });

  it("never lets the maximum drop below committed capacity", async () => {
    await expectError(
      services.operators.updateOperatorSettings(COMPOSTERA, { maxCapacityKg: 100 }),
      "invalid_operator_settings",
      "committedKg",
    );
  });
});

describe("tracking list", () => {
  const stages = async () =>
    Object.groupBy(await services.tracking.listTracking(), (entry) => entry.stage);

  it("groups the demo history by follow-up stage, with the operator's name", async () => {
    const byStage = await stages();
    expect(byStage.to_receive?.length).toBe(2);
    expect(byStage.to_process?.length).toBe(1);
    expect(byStage.processed?.length).toBe(3);
    expect(byStage.returned?.length).toBe(1);
    for (const entry of Object.values(byStage).flat()) {
      expect(entry!.operatorName).toMatch(/Demo$/);
      expect(entry!.assignment.lotId).toBe(entry!.lot.id);
    }
  });

  it("follows a lot from confirmation to processing", async () => {
    const lot = await services.lots.registerLot(scraps);
    const { proposal } = await services.allocation.evaluateAndPropose(lot.id);
    const assignment = await services.allocation.confirmAssignment(lot.id, proposal!.operatorId);
    const stageOf = async () =>
      (await services.tracking.listTracking()).find((entry) => entry.lot.id === lot.id)?.stage;

    expect(await stageOf()).toBe("to_receive");
    await services.tracking.recordReception(assignment.id, 180);
    expect(await stageOf()).toBe("to_process");
    await services.tracking.recordProcessing(assignment.id, 150);
    expect(await stageOf()).toBe("processed");
  });

  it("shows operator refusals until the lot is evaluated again, but never refused proposals", async () => {
    const refused = await services.lots.registerLot(scraps);
    const { proposal } = await services.allocation.evaluateAndPropose(refused.id);
    const assignment = await services.allocation.confirmAssignment(refused.id, proposal!.operatorId);
    await services.tracking.recordOperatorRejection(assignment.id, "Sin espacio");

    const notConfirmed = await services.lots.registerLot({ ...scraps, quantity: 50 });
    await services.allocation.evaluateAndPropose(notConfirmed.id);
    await services.allocation.rejectProposal(notConfirmed.id, "El generador lo retiró");

    const ids = async () => (await services.tracking.listTracking()).map((entry) => entry.lot.id);
    expect(await ids()).toContain(refused.id);
    expect(await ids()).not.toContain(notConfirmed.id);

    await services.allocation.evaluateAndPropose(refused.id);
    expect(await ids()).not.toContain(refused.id);
  });
});
