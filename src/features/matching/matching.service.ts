import { ServiceError, type ServiceContext } from "@/features/shared/service";
import { rankDestinations, type Evaluation, type MatchContext } from "./evaluate";

/** Every destination for these items, ranked; the citizen sees why each one fits or not. */
export async function findDestinations(
  ctx: ServiceContext,
  itemIds: readonly string[],
  context: MatchContext,
): Promise<Evaluation[]> {
  const [allItems, operators] = await Promise.all([
    ctx.repository.list("wasteItems"),
    ctx.repository.list("operators"),
  ]);
  const items = itemIds.map((id) => {
    const item = allItems.find((i) => i.id === id);
    if (!item) throw new ServiceError("not_found", ["wasteItem", id]);
    return item;
  });
  return rankDestinations(operators, items, context);
}
