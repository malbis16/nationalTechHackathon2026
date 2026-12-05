import { beforeEach, describe, expect, it } from "vitest";
import { demoOperators } from "@/data/demo-operators";
import { ownHousehold } from "@/data/demo-users";
import { createServiceContext, type ServiceContext } from "@/features/shared/service";
import { registerWasteItem } from "@/features/waste/waste.service";
import { createInMemoryRepository } from "@/lib/storage/memory-repository";
import type { WasteItemInput } from "@/types";
import {
  acceptRequest,
  cancelRequest,
  completeRequest,
  createRequest,
  getRequestDetail,
  listRequests,
  rejectRequest,
  reviewRequest,
  scheduleRequest,
  type NewRequestInput,
} from "./request.service";

const phone: WasteItemInput = {
  name: "Celular",
  category: "raee",
  subtype: "mobile_phone",
  quantity: 2,
  unit: "unit",
  condition: "damaged",
  neighborhood: "centro",
  preferredMode: "pickup",
};
const aa: WasteItemInput = { ...phone, name: "Pilas AA", category: "batteries", subtype: "household_battery", quantity: 12 };

describe("individual requests", () => {
  let ctx: ServiceContext;
  let ids: number;
  let clock: number;

  beforeEach(() => {
    ids = 0;
    clock = Date.parse("2026-12-05T12:00:00.000Z");
    const repository = createInMemoryRepository({ users: [ownHousehold(new Date(clock))], operators: demoOperators });
    ctx = createServiceContext(repository, { now: () => new Date((clock += 60_000)), newId: () => `id-${++ids}` });
  });

  const itemStatus = async (id: string) => (await ctx.repository.list("wasteItems")).find((i) => i.id === id)?.status;
  const pickupOf = (itemId: string): NewRequestInput => ({
    wasteItemIds: [itemId],
    requestType: "pickup",
    operatorId: "demo-op-ecorecoleccion",
    neighborhood: "centro",
  });

  it("a pickup request is created pending, awaiting the operator, and reserves the items", async () => {
    const item = await registerWasteItem(ctx, "me", phone);
    const request = await createRequest(ctx, "me", { ...pickupOf(item.id), address: "  Calle 1  " });
    expect(request).toMatchObject({ status: "pending", confirmationType: "awaiting_operator", address: "Calle 1" });
    expect(await itemStatus(item.id)).toBe("reserved");
    const { events } = await getRequestDetail(ctx, request.id);
    expect(events.map((e) => [e.action, e.newStatus, e.actorType])).toEqual([["submit", "pending", "user"]]);
    expect(await listRequests(ctx, "me")).toHaveLength(1);
  });

  it("a drop-off request is created correctly (no address kept)", async () => {
    const item = await registerWasteItem(ctx, "me", aa);
    const request = await createRequest(ctx, "me", {
      wasteItemIds: [item.id],
      requestType: "dropoff",
      operatorId: "demo-op-punto-pilas",
      neighborhood: "centro",
      address: "No se comparte",
    });
    expect(request.status).toBe("pending");
    expect(request).not.toHaveProperty("address");
  });

  it("refuses incompatible destinations with the reasons, and items already in a request", async () => {
    const item = await registerWasteItem(ctx, "me", phone);
    await expect(
      createRequest(ctx, "me", { ...pickupOf(item.id), operatorId: "demo-op-punto-pilas" }),
    ).rejects.toMatchObject({ code: "destination_not_compatible", details: expect.arrayContaining(["no_pickup"]) });
    await createRequest(ctx, "me", pickupOf(item.id));
    await expect(createRequest(ctx, "me", pickupOf(item.id))).rejects.toMatchObject({ code: "item_not_available" });
  });

  it("never mixes batteries with other waste, and only sends the household's own items", async () => {
    const item = await registerWasteItem(ctx, "me", phone);
    const battery = await registerWasteItem(ctx, "me", aa);
    await expect(
      createRequest(ctx, "me", { ...pickupOf(item.id), wasteItemIds: [item.id, battery.id] }),
    ).rejects.toMatchObject({ code: "mixed_batteries" });
    await expect(createRequest(ctx, "someone", pickupOf(item.id))).rejects.toMatchObject({ code: "not_found" });
  });

  it("rejects a preferred date in the past", async () => {
    const item = await registerWasteItem(ctx, "me", phone);
    await expect(
      createRequest(ctx, "me", { ...pickupOf(item.id), preferredDate: "2026-12-01" }),
    ).rejects.toMatchObject({ code: "invalid_data", details: ["preferredDate"] });
  });

  it("follows the operator's answer through to a recorded delivery", async () => {
    const item = await registerWasteItem(ctx, "me", phone);
    const { id } = await createRequest(ctx, "me", pickupOf(item.id));
    // Scheduling needs a prior acceptance.
    await expect(scheduleRequest(ctx, id, "2026-12-12T14:00:00Z")).rejects.toMatchObject({ code: "invalid_transition" });
    await reviewRequest(ctx, id);
    expect((await acceptRequest(ctx, id)).confirmationType).toBe("demo");
    await scheduleRequest(ctx, id, "2026-12-12T14:00:00Z");
    await expect(completeRequest(ctx, id, "  ")).rejects.toMatchObject({ code: "evidence_required" });
    const done = await completeRequest(ctx, id, "Recibido por el operador demo");
    expect(done.status).toBe("completed");
    expect(await itemStatus(item.id)).toBe("delivered");
    // Completed requests can no longer be cancelled.
    await expect(cancelRequest(ctx, id)).rejects.toMatchObject({ code: "invalid_transition" });
    const { events } = await getRequestDetail(ctx, id);
    expect(events.map((e) => e.action)).toEqual(["submit", "review", "accept", "schedule", "complete"]);
  });

  it("a rejection keeps its reason and releases the items (section 9)", async () => {
    const item = await registerWasteItem(ctx, "me", phone);
    const { id } = await createRequest(ctx, "me", pickupOf(item.id));
    const rejected = await rejectRequest(ctx, id, "Sin cupo esta semana");
    expect(rejected).toMatchObject({ status: "rejected", rejectionReason: "Sin cupo esta semana" });
    expect(await itemStatus(item.id)).toBe("available");
    const { events } = await getRequestDetail(ctx, id);
    expect(events.at(-1)).toMatchObject({ action: "reject", previousStatus: "pending", actorType: "operator" });
  });

  it("the citizen can cancel an accepted request; the items are free again", async () => {
    const item = await registerWasteItem(ctx, "me", phone);
    const { id } = await createRequest(ctx, "me", pickupOf(item.id));
    await acceptRequest(ctx, id);
    expect((await cancelRequest(ctx, id, "Ya lo entregué")).status).toBe("cancelled");
    expect(await itemStatus(item.id)).toBe("available");
  });
});
