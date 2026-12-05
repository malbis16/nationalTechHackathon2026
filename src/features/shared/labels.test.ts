import { describe, expect, it } from "vitest";
import { BLOCK_CODES, MATCH_CODES, PENDING_CODES, ROUTES } from "@/features/allocation/reasons";
import { LOT_TRANSITIONS } from "@/features/lots/lot-status";
import en from "@/lib/i18n/messages/en.json";
import es from "@/lib/i18n/messages/es.json";
import { LOT_EVENT_ACTIONS, LOT_STATUSES } from "@/types/domain";
import { SERVICE_ERROR_CODES } from "./service";

describe("every code the engine and services emit has a label", () => {
  it.each([
    ["es", es],
    ["en", en],
  ] as const)("%s", (_locale, dict) => {
    for (const code of [...BLOCK_CODES, ...PENDING_CODES, ...MATCH_CODES]) {
      expect(dict.reasons, code).toHaveProperty(code);
    }
    for (const code of SERVICE_ERROR_CODES) expect(dict.errors, code).toHaveProperty(code);
    for (const action of LOT_EVENT_ACTIONS) expect(dict.eventAction, action).toHaveProperty(action);
    for (const route of ROUTES) expect(dict.domain.route, route).toHaveProperty(route);
  });
});

describe("lot status machine", () => {
  it("defines transitions for every status and keeps processed and cancelled terminal", () => {
    expect(Object.keys(LOT_TRANSITIONS).sort()).toEqual([...LOT_STATUSES].sort());
    expect(LOT_TRANSITIONS.processed).toEqual([]);
    expect(LOT_TRANSITIONS.cancelled).toEqual([]);
  });

  it("only reaches assigned from a proposal or a reviewed lot", () => {
    const sources = LOT_STATUSES.filter((status) => LOT_TRANSITIONS[status].includes("assigned"));
    expect(sources.sort()).toEqual(["pending_review", "proposed"]);
  });
});
