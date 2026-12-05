import { describe, expect, it } from "vitest";
import { demoOperators } from "@/data/demo-operators";
import { evaluateOperator } from "@/features/matching/evaluate";
import { createServiceContext } from "@/features/shared/service";
import { createInMemoryRepository } from "@/lib/storage/memory-repository";
import { getOperator, updateOperatorStatus } from "./operator.service";

describe("operator administration", () => {
  it("changes availability and activity, and matching follows at once", async () => {
    const ctx = createServiceContext(createInMemoryRepository({ operators: demoOperators }));
    const phone = { id: "p", category: "raee", subtype: "mobile_phone", condition: "working" } as const;
    const context = { mode: "dropoff", neighborhood: "centro" } as const;

    // Unknown availability: subject to confirmation.
    const before = await getOperator(ctx, "demo-op-centro-recepcion");
    expect(evaluateOperator(before, [phone], context).level).toBe("needs_confirmation");

    const available = await updateOperatorStatus(ctx, before.id, { availability: "available" });
    expect(evaluateOperator(available, [phone], context).level).toBe("compatible");

    const inactive = await updateOperatorStatus(ctx, before.id, { active: false });
    expect(inactive.availability).toBe("available");
    expect(evaluateOperator(inactive, [phone], context).level).toBe("not_compatible");

    await expect(updateOperatorStatus(ctx, "nope", { active: true })).rejects.toMatchObject({ code: "not_found" });
  });
});
