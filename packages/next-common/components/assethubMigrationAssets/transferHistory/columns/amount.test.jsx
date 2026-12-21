import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { useAssetsTransfersHistoryAmountColumn } from "./amount";
import { colAmount } from "../../foreignAssets/transfers/columns/amount";

vi.mock("next-common/context/chain", () => ({
  useChain: () => "assethub-polkadot",
  useChainSettings: () => ({ decimals: 10, symbol: "DOT" }),
}));
vi.mock("next-common/utils/chain", () => ({ isAssetHubChain: () => true }));
vi.mock("next-common/utils/viewfuncs", () => ({}));
vi.mock("next-common/utils/estimateBlocksTimeV2", () => ({}));
vi.mock("next-common/components/assethubMigrationAssets/assetsList", () => ({
  TokenSymbol: () => null,
}));
vi.mock("next-common/components/valueDisplay", () => ({
  default: ({ value, symbol }) => `${value} ${symbol}`,
}));

function Amount({ item, foreign }) {
  const ordinary = useAssetsTransfersHistoryAmountColumn();
  return (foreign ? colAmount : ordinary).render(item);
}

it.each([false, true])(
  "keeps zero decimals, zero amounts and large values (foreign %s)",
  (foreign) => {
    function render(balance, decimals) {
      return renderToStaticMarkup(
        <Amount
          foreign={foreign}
          item={{ balance, metadata: { decimals, symbol: "UNIT" } }}
        />,
      );
    }
    expect(render("12", 0)).toContain(">12 UNIT<");
    expect(render("0", 6)).toContain(">0 UNIT<");
    expect(render("12345678901234567890123456", 6)).toContain(
      ">12345678901234567890.123456 UNIT<",
    );
  },
);

it("uses the chain precision for native Asset Hub transfers", () => {
  expect(
    renderToStaticMarkup(
      <Amount item={{ balance: "10000000000", isNativeAsset: true }} />,
    ),
  ).toContain(">1 DOT<");
});

it.each([false, true])(
  "hides raw units when precision is missing (foreign %s)",
  (foreign) => {
    for (const metadata of [
      undefined,
      {},
      { decimals: null, symbol: "UNIT" },
    ]) {
      const markup = renderToStaticMarkup(
        <Amount foreign={foreign} item={{ balance: "1000000", metadata }} />,
      );
      expect(markup).toContain(">-<");
      expect(markup).not.toContain("1000000");
    }
  },
);
