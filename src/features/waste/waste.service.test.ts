import { beforeEach, describe, expect, it } from "vitest";
import { ownHousehold } from "@/data/demo-users";
import { createServiceContext, ServiceError, type ServiceContext } from "@/features/shared/service";
import { createInMemoryRepository } from "@/lib/storage/memory-repository";
import type { WasteItemInput } from "@/types";
import {
  deleteWasteItem,
  getWasteItem,
  listWasteItems,
  registerWasteItem,
  updateWasteItem,
} from "./waste.service";

const phone: WasteItemInput = {
  name: "Celular viejo",
  category: "raee",
  subtype: "mobile_phone",
  quantity: 1,
  unit: "unit",
  condition: "damaged",
  neighborhood: "centro",
  preferredMode: "pickup",
};

async function expectError(promise: Promise<unknown>, code: string) {
  await expect(promise).rejects.toBeInstanceOf(ServiceError);
  await expect(promise).rejects.toMatchObject({ code });
}

describe("waste registration", () => {
  let ctx: ServiceContext;
  let clock: number;
  let ids: number;

  beforeEach(() => {
    clock = Date.parse("2026-12-05T12:00:00.000Z");
    ids = 0;
    const repository = createInMemoryRepository({ users: [ownHousehold(new Date(clock))] });
    ctx = createServiceContext(repository, {
      now: () => new Date((clock += 60_000)),
      newId: () => `item-${++ids}`,
    });
  });

  it("registers a valid item as available, manual by default", async () => {
    const item = await registerWasteItem(ctx, "me", { ...phone, description: "" });
    expect(item).toMatchObject({ id: "item-1", userId: "me", status: "available", source: "manual" });
    expect(item).not.toHaveProperty("description");
    expect(await getWasteItem(ctx, "item-1")).toEqual(item);
  });

  it("rejects missing fields, non-positive quantities and subtypes of another category (A.1, A.2)", async () => {
    await expectError(registerWasteItem(ctx, "me", { ...phone, name: " " }), "invalid_data");
    await expectError(registerWasteItem(ctx, "me", { ...phone, quantity: 0 }), "invalid_data");
    await expectError(registerWasteItem(ctx, "me", { ...phone, quantity: -2 }), "invalid_data");
    await expectError(registerWasteItem(ctx, "me", { ...phone, category: "batteries" }), "invalid_data");
    await expect(registerWasteItem(ctx, "me", { ...phone, quantity: 0 })).rejects.toMatchObject({
      details: ["quantity"],
    });
    expect(await listWasteItems(ctx, "me")).toEqual([]);
  });

  it("needs an existing household", async () => {
    await expectError(registerWasteItem(ctx, "nobody", phone), "not_found");
  });

  it("keeps a swollen battery registered, without a hidden default", async () => {
    const battery = await registerWasteItem(ctx, "me", {
      ...phone,
      name: "Batería hinchada",
      category: "batteries",
      subtype: "device_battery",
      condition: "swollen_or_leaking",
    });
    expect(battery.condition).toBe("swollen_or_leaking");
  });

  it("lists a household's items, newest first", async () => {
    await registerWasteItem(ctx, "me", phone);
    await registerWasteItem(ctx, "me", { ...phone, name: "Laptop", subtype: "laptop" });
    expect((await listWasteItems(ctx, "me")).map((i) => i.name)).toEqual(["Laptop", "Celular viejo"]);
    expect(await listWasteItems(ctx, "someone-else")).toEqual([]);
  });

  it("edits and deletes only available items", async () => {
    const item = await registerWasteItem(ctx, "me", phone);
    const updated = await updateWasteItem(ctx, item.id, { ...phone, quantity: 3 });
    expect(updated).toMatchObject({ quantity: 3, createdAt: item.createdAt, status: "available" });
    expect(updated.updatedAt > item.updatedAt).toBe(true);

    await ctx.repository.save("wasteItems", { ...updated, status: "reserved" });
    await expectError(updateWasteItem(ctx, item.id, phone), "item_not_editable");
    await expectError(deleteWasteItem(ctx, item.id), "item_not_editable");

    const other = await registerWasteItem(ctx, "me", phone);
    await deleteWasteItem(ctx, other.id);
    await expectError(getWasteItem(ctx, other.id), "not_found");
  });
});
