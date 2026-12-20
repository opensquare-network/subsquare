import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import ReferendumCallTab from "./referendumCallTab";
import { isAssetHubMigrated } from "next-common/utils/consts/isAssetHubMigrated";

vi.mock("next-common/utils/consts/isAssetHubMigrated", () => ({
  isAssetHubMigrated: vi.fn(),
}));
vi.mock("next-common/lib/dynamic/clientOnly", () => ({
  default:
    () =>
    ({ indexer }) =>
      indexer?.blockHash,
}));
vi.mock("next-common/context/referenda/call", () => ({ default: () => null }));
vi.mock("next-common/context/migration/conditionalApi", () => ({
  MigrationConditionalApiProvider: ({ indexer }) => indexer.blockHash,
}));

it.each([
  [true, true, "relay-proposal"],
  [true, false, "relay-proposal"],
  [false, false, "referendum"],
])(
  "selects the call block for migrated=%s and PAPI=%s",
  (migrated, enablePapi, expected) => {
    vi.stubGlobal("React", React);
    try {
      isAssetHubMigrated.mockReturnValue(migrated);
      const html = renderToStaticMarkup(
        <ReferendumCallTab
          enablePapi={enablePapi}
          indexer={{ blockTime: 101, blockHash: "referendum" }}
          proposalIndexer={{ blockTime: 99, blockHash: "relay-proposal" }}
        />,
      );
      expect(html).toBe(expected);
    } finally {
      vi.unstubAllGlobals();
    }
  },
);
