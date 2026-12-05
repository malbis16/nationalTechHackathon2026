import { z } from "zod";
import { NEIGHBORHOODS } from "@/types/domain";

/**
 * A household. The MVP has no real authentication: the person acts as one of the
 * households of the active workspace (several demo households in simulated mode).
 */
export const userSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1).max(80),
  email: z.email().optional(),
  phone: z.string().trim().max(30).optional(),
  neighborhood: z.enum(NEIGHBORHOODS),
  isDemo: z.boolean(),
  createdAt: z.iso.datetime(),
});

export type User = z.infer<typeof userSchema>;
