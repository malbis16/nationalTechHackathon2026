import { ServiceError } from "@/features/shared/service";
import type { Dictionary } from "./dictionaries";

/**
 * Turns any thrown value into translated text. Service error details that are
 * rules-engine reason codes are translated too, so users see why something was refused.
 */
export function describeError(t: Dictionary, error: unknown): { message: string; details: string[] } {
  if (error instanceof ServiceError) {
    const reasons = t.reasons as Record<string, string>;
    return {
      message: t.errors[error.code],
      details: error.details.filter((code) => code in reasons).map((code) => reasons[code]),
    };
  }
  console.error(error);
  return { message: t.errors.unexpected, details: [] };
}
