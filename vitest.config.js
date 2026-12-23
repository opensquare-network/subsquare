import { defineConfig } from "vitest/config";
import { transformWithOxc } from "vite";

export default defineConfig({
  plugins: [
    {
      name: "next-common-jsx",
      enforce: "pre",
      transform(code, id) {
        // Next also handles JSX in these .js files.
        if (
          /\/next-common\/context\/coretime\/.*\.js$/.test(id) ||
          /\/next-common\/components\/referenda\/trackPanel\/[^/]+\.js$/.test(
            id,
          ) ||
          id.endsWith(
            "/next-common/components/detail/common/openGov/track.js",
          ) ||
          id.endsWith("/next-common/components/gov2/trackTag.js") ||
          id.endsWith("/next-common/context/singleton.js") ||
          id.endsWith("/next-common/components/preImages/preImagesList.js")
        ) {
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
