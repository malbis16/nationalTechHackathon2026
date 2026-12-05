import { describe, expect, it } from "vitest";
import { CHECK_CODES } from "@/features/matching/checks";
import { REQUEST_ACTION_CODES } from "@/features/requests/transitions";
import { HANDLING_NOTES } from "@/features/waste/catalog";
import en from "@/lib/i18n/messages/en.json";
import es from "@/lib/i18n/messages/es.json";
import { SERVICE_ERROR_CODES } from "./service";

// Domain vocabularies are checked (exact key sets) in lib/i18n/config.test.ts.
describe("every code the catalog and services emit has a label", () => {
  it.each([
    ["es", es],
    ["en", en],
  ] as const)("%s", (_locale, dict) => {
    for (const note of HANDLING_NOTES) expect(dict.handling, note).toHaveProperty(note);
    for (const code of SERVICE_ERROR_CODES) expect(dict.errors, code).toHaveProperty(code);
    for (const code of CHECK_CODES) expect(dict.reasons, code).toHaveProperty(code);
    for (const action of REQUEST_ACTION_CODES) expect(dict.requests.action, action).toHaveProperty(action);
  });
});
