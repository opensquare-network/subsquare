import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, expect, it, vi } from "vitest";
import { useChain, useChainSettings } from "next-common/context/chain";
import { useOnchainData, usePostState } from "next-common/context/post";
import Metadata from "./metadata";
import PayHint from "./payout/paidInfo";

vi.mock("next-common/context/chain", () => ({
  useChain: vi.fn(),
  useChainSettings: vi.fn(),
}));
vi.mock("next-common/context/post", () => ({
  useOnchainData: vi.fn(),
  usePostState: vi.fn(),
}));
vi.mock("next-common/components/listInfo/kvList", () => ({
  default: ({ data }) =>
    data.map(([key, value]) => (
      <div key={key}>
        {key} {value}
      </div>
    )),
}));
vi.mock("next-common/components/user/addressUser", () => ({
  default: ({ add }) => add,
}));
vi.mock("next-common/components/common/block/heightWithTime", () => ({
  default: ({ height }) => `#${height}`,
}));
vi.mock("next-common/components/externalLink", () => ({ default: "a" }));
vi.mock("next-common/components/treasury/common/styled", () => ({
  ClaimInfoText: "span",
}));
vi.mock("next-common/components/valueDisplay", () => ({
  default: ({ value, symbol }) => `${value} ${symbol}`,
}));
vi.mock("next-common/utils", () => ({
  toPrecisionNumber: (amount, decimals) => Number(amount) / 10 ** decimals,
}));
vi.mock(
  "next-common/components/pages/components/gov2/business/beneficiaryDetailButton",
  () => ({
    default: ({ beneficiaryLocation }) => (
      <button>{JSON.stringify(beneficiaryLocation)}</button>
    ),
  }),
);

beforeEach(() => {
  useChain.mockReturnValue("kusama");
  useChainSettings.mockReturnValue({
    decimals: 12,
    assethubMigration: { statescanAssethubDomain: "assethub-kusama" },
  });
  usePostState.mockReturnValue("Paid");
});

function render(extracted) {
  const spend = { index: 0, meta: { validFrom: 0, expireAt: 100 }, extracted };
  useOnchainData.mockReturnValue(spend);
  return renderToStaticMarkup(
    <>
      <Metadata spend={spend} />
      <PayHint />
    </>,
  );
}

it("renders a location-only beneficiary such as Kusama spend #0", () => {
  const html = render({
    amount: 1100000000000,
    assetKind: { type: "native", symbol: "KSM", chain: "assethub" },
    beneficiary: null,
    beneficiaryLocation: { v3: { parents: 1 } },
  });
  expect(html).toContain("1.1 KSM");
  expect(html).toContain("parents");
  expect(html).toContain("Valid From #0");
  expect(html).toContain("This spend has been paid.");
  expect(html).not.toContain("statescan.io");
});

it.each([
  ["kusama", "assethub-kusama"],
  ["polkadot", "assethub-polkadot"],
  ["collectives", "assethub-polkadot"],
  ["westend-collectives", "assethub-westend"],
])(
  "links both beneficiary views to the correct Asset Hub on %s",
  (chain, domain) => {
    useChain.mockReturnValue(chain);
    useChainSettings.mockReturnValue({
      decimals: 10,
      assethubMigration: chain.includes("collectives")
        ? undefined
        : { statescanAssethubDomain: domain },
    });
    const html = render({
      amount: 1500000,
      assetKind: { type: "assets", symbol: "USDT" },
      beneficiary: { chain: "assethub", address: "Alice" },
    });
    expect(html).toContain("1.5 USDT");
    expect(
      html.split(`https://${domain}.statescan.io/#/accounts/Alice`),
    ).toHaveLength(3);
  },
);

it("skips links to unrelated chains and handles an unknown asset", () => {
  const html = render({
    amount: 1,
    assetKind: { type: "native", symbol: "KSM" },
    beneficiary: { chain: "other", address: "Bob" },
  });
  expect(html).toContain("Bob");
  expect(html).not.toContain("statescan.io");
  expect(render({ assetKind: null, beneficiary: null })).not.toContain(
    "Request",
  );
});
