import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

/** Only for `npm run eval:ia`: calls the real Gemini API, so it is kept out of `npm test`. */
export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    environment: "node",
    include: ["scripts/**/*.eval.ts"],
    testTimeout: 30 * 60 * 1000,
  },
});
