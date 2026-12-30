import { defineConfig } from "vitest/config";

// Many tests play whole fights, which takes long on a slow or busy computer. The limit is only there to stop a test
// that hangs, so it is far above what the slowest test needs.
export default defineConfig({
  test: { testTimeout: 90_000, hookTimeout: 90_000 },
});
