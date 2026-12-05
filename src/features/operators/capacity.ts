import type { Operator } from "@/types";
import { availableCapacityKg } from "./operator.schema";

export class CapacityError extends Error {
  constructor(
    readonly operatorId: string,
    readonly requestedKg: number,
    readonly availableKg: number,
  ) {
    super(`Operator ${operatorId} has ${availableKg} kg available; ${requestedKg} kg requested`);
    this.name = "CapacityError";
  }
}

/** Rule 7.4: confirming an assignment reserves its quantity. Never exceeds capacity. */
export function reserveCapacity(operator: Operator, kg: number): Operator {
  if (!(kg > 0)) throw new RangeError("Reserved quantity must be positive");
  const available = availableCapacityKg(operator);
  if (kg > available) throw new CapacityError(operator.id, kg, available);
  return { ...operator, committedKg: operator.committedKg + kg };
}

/** Rule 7.4: cancelling or rejecting an assignment releases its reservation. */
export function releaseCapacity(operator: Operator, kg: number): Operator {
  if (!(kg > 0)) throw new RangeError("Released quantity must be positive");
  return { ...operator, committedKg: Math.max(0, operator.committedKg - kg) };
}
