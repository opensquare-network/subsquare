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
          /\/next\/pages\/democracy\/(proposals|externals)\/\[id\]\.js$/.test(
            id,
          ) ||
          id.endsWith("/next-common/components/detail/container/Meta.js") ||
          id.endsWith("/next-common/components/detail/common/TypeTag.js") ||
          /\/next-common\/components\/tags\/state\/.*\.js$/.test(id) ||
          id.endsWith("/next-common/components/myDeposits/democracy.js") ||
          id.endsWith("/next-common/components/myDeposits/treasury/tips.js") ||
          id.endsWith("/next-common/components/profile/treasury/column.js") ||
          id.endsWith(
            "/next-common/components/overview/recentProposals/fellowshipTreasury.js",
          ) ||
          /\/next-common\/context\/coretime\/.*\.js$/.test(id) ||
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
