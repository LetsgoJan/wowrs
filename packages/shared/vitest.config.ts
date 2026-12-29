import { defineConfig } from "vitest/config";

// Some tests walk over the whole map, which takes long on a busy computer. The limit is only there to stop a test
// that hangs, so it is far above what the slowest test needs.
export default defineConfig({
  test: { testTimeout: 60_000 },
});
