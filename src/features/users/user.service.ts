import type { ServiceContext } from "@/features/shared/service";
import type { User } from "@/types";

/** Households of the active workspace. */
export async function listUsers(ctx: ServiceContext): Promise<User[]> {
  return ctx.repository.list("users");
}
