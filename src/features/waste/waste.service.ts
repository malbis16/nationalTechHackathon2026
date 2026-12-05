import { ServiceError, timestampOf, type ServiceContext } from "@/features/shared/service";
import type { DataSource, WasteItem, WasteItemInput } from "@/types";
import { wasteItemInputSchema } from "./waste-item.schema";

/** Rules A.1–A.2: required fields, positive quantity, subtype within its category. */
function parseInput(input: WasteItemInput): WasteItemInput {
  const result = wasteItemInputSchema.safeParse(input);
  if (!result.success) {
    throw new ServiceError(
      "invalid_data",
      result.error.issues.map((issue) => issue.path.join(".")),
    );
  }
  // Optional text left empty is not stored.
  const data = { ...result.data };
  if (!data.description) delete data.description;
  if (!data.imageUrl) delete data.imageUrl;
  return data;
}

async function requireItem(ctx: ServiceContext, itemId: string): Promise<WasteItem> {
  const item = (await ctx.repository.list("wasteItems")).find((i) => i.id === itemId);
  if (!item) throw new ServiceError("not_found", ["wasteItem", itemId]);
  return item;
}

/** Once an item is part of a request it can no longer be edited or deleted. */
function requireAvailable(item: WasteItem) {
  if (item.status !== "available") throw new ServiceError("item_not_editable", [item.status]);
}

/** A household's waste, most recent first. */
export async function listWasteItems(ctx: ServiceContext, userId: string): Promise<WasteItem[]> {
  return (await ctx.repository.list("wasteItems"))
    .filter((item) => item.userId === userId)
    .toSorted((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id));
}

export async function getWasteItem(ctx: ServiceContext, itemId: string): Promise<WasteItem> {
  return requireItem(ctx, itemId);
}

export async function registerWasteItem(
  ctx: ServiceContext,
  userId: string,
  input: WasteItemInput,
  source: DataSource = "manual",
): Promise<WasteItem> {
  const users = await ctx.repository.list("users");
  if (!users.some((user) => user.id === userId)) throw new ServiceError("not_found", ["user", userId]);
  const now = timestampOf(ctx);
  const item: WasteItem = {
    ...parseInput(input),
    id: ctx.newId(),
    userId,
    status: "available",
    source,
    createdAt: now,
    updatedAt: now,
  };
  await ctx.repository.save("wasteItems", item);
  return item;
}

export async function updateWasteItem(ctx: ServiceContext, itemId: string, input: WasteItemInput): Promise<WasteItem> {
  const item = await requireItem(ctx, itemId);
  requireAvailable(item);
  const { id, userId, status, source, createdAt } = item;
  const updated: WasteItem = { ...parseInput(input), id, userId, status, source, createdAt, updatedAt: timestampOf(ctx) };
  await ctx.repository.save("wasteItems", updated);
  return updated;
}

export async function deleteWasteItem(ctx: ServiceContext, itemId: string): Promise<void> {
  requireAvailable(await requireItem(ctx, itemId));
  await ctx.repository.remove("wasteItems", itemId);
}
