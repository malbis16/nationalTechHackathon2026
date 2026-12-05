import type { z } from "zod";
import { groupMemberSchema, neighborhoodGroupSchema } from "@/features/community/group.schema";
import { operatorSchema } from "@/features/operators/operator.schema";
import { historyEventSchema } from "@/features/requests/history-event.schema";
import { collectionRequestSchema } from "@/features/requests/request.schema";
import { userSchema } from "@/features/users/user.schema";
import { wasteItemSchema } from "@/features/waste/waste-item.schema";

/** Every persisted collection and the schema each record is validated against. */
export const COLLECTIONS = {
  users: userSchema,
  operators: operatorSchema,
  wasteItems: wasteItemSchema,
  requests: collectionRequestSchema,
  groups: neighborhoodGroupSchema,
  groupMembers: groupMemberSchema,
  events: historyEventSchema,
} as const;

export type CollectionName = keyof typeof COLLECTIONS;
export type EntityOf<K extends CollectionName> = z.output<(typeof COLLECTIONS)[K]>;

/** A full snapshot of a workspace: one array per collection. */
export type RepositoryData = { [K in CollectionName]: EntityOf<K>[] };

export const COLLECTION_NAMES = Object.keys(COLLECTIONS) as CollectionName[];

export function emptyData(): RepositoryData {
  return Object.fromEntries(COLLECTION_NAMES.map((name) => [name, []])) as unknown as RepositoryData;
}
