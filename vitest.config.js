import { defineConfig } from "vitest/config";
import { transformWithOxc } from "vite";

export default defineConfig({
  plugins: [
    {
      name: "coretime-context-jsx",
      enforce: "pre",
      transform(code, id) {
        // These providers use JSX in .js files, which Next handles by default.
        if (/\/next-common\/context\/coretime\/.*\.js$/.test(id)) {
          return transformWithOxc(code, id, { lang: "jsx" });
        }
      },
    },
  ],
  test: {
    env: {
      CHAIN: "polkadot",
      NEXT_PUBLIC_CHAIN: "polkadot",
    },
  },
});
