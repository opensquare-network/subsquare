import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import DefaultPostItem from "./defaultPostItem";
import ReferendumPostItemTitleValue from "./referendaPostList/titleValue";
import { getRequestColumn } from "../overview/recentProposals/columns";

vi.mock("./common", () => ({
  PostItemLayout: ({ header }) => header,
  PostItemTitle: () => null,
  PostItemAmount: ({ amount, blockHeight, showFaitPrice }) =>
    `${amount} at ${blockHeight}${showFaitPrice ? " fiat" : ""}`,
  PostItemSpends: ({ spends, showFaitPrice }) =>
    spends.map((s) => s.amount).join(",") + (showFaitPrice ? " fiat" : ""),
  PostItemProposalMethod: ({ method }) => method ?? null,
  PostItemUser: "div",
  PostItemTreasuryTag: "div",
  PostItemDemocracyTag: "div",
  PostItemTime: "div",
  PostItemCommentCount: "div",
  PostItemLabel: "div",
  PostItemMalicious: "div",
  PostItemAISummary: "div",
  PostItemBanner: "div",
}));
vi.mock("./treasuryAllSpends", () => ({
  default: ({ allSpends }) => allSpends.map((s) => s.amount).join(","),
}));
vi.mock("../valueDisplay", () => ({
  default: ({ value, symbol }) => `${value} ${symbol}`,
}));
vi.mock("next-common/utils/consts/settings", () => ({
  default: () => ({ symbol: "DOT", decimals: 10 }),
}));
vi.mock("next-common/utils/constants", () => ({ CHAIN: "polkadot" }));
vi.mock("next-common/utils/viewfuncs", () => ({}));
vi.mock("next-common/context/chain", () => ({}));
vi.mock("next-common/utils/gov2/result", () => ({}));
vi.mock("next-common/utils/collective/result", () => ({}));
vi.mock("next-common/utils/viewfuncs/formatTimeAgo", () => ({}));
vi.mock("../gov2/trackTag", () => ({}));
vi.mock("./postTitle", () => ({}));
vi.mock("./votesSummaryBar", () => ({}));
vi.mock("../styled/flex", () => ({}));
vi.mock("../tags/state/tag", () => ({}));
vi.mock("../tags/state/styled", () => ({}));
vi.mock("../link", () => ({}));

beforeEach(() => vi.stubGlobal("React", React));
afterEach(() => vi.unstubAllGlobals());

const batch = {
  allSpends: [{ amount: "12" }, { amount: "13" }],
  allFundBounties: [{ amount: "14" }],
  proposal: { method: "batch" },
};

function render(data) {
  return {
    post: renderToStaticMarkup(<DefaultPostItem data={data} />),
    referendum: renderToStaticMarkup(
      <ReferendumPostItemTitleValue data={data} showFaitPrice />,
    ),
    request: renderToStaticMarkup(getRequestColumn().cellRender(data)),
  };
}

it.each([
  [true, 0, "90", "0", "0 DOT"],
  [true, "0", "90", "0", "0 DOT"],
  [true, "9007199254740993", 0, "9007199254740993", "900719.9254740993 DOT"],
  [false, "50", 0, "0", "0 DOT"],
  [false, "50", "25000000000", "25000000000", "2.5 DOT"],
])(
  "selects the direct amount before spends for isTreasury=%s, amount=%s, value=%s",
  (isTreasury, amount, value, selected, request) => {
    const data = {
      value,
      indexer: { blockHeight: 123 },
      onchainData: { ...batch, isTreasury, treasuryInfo: { amount } },
    };
    expect(render(data)).toEqual({
      post: `${selected} at 123`,
      referendum: `${selected} at 123 fiat`,
      request,
    });
  },
);

it.each([
  [{ ...batch, isTreasury: true }, "12,13"],
  [{ ...batch, isTreasury: true, treasuryInfo: { amount: null } }, "12,13"],
  [{ ...batch, isTreasury: true, allSpends: [] }, "14"],
  [{ ...batch, isTreasury: true, allSpends: undefined }, "14"],
])(
  "uses spends before bounties and ignores unrelated value for %j",
  (onchainData, spends) => {
    expect(render({ value: "99", onchainData })).toEqual({
      post: spends,
      referendum: `${spends} fiat`,
      request: spends,
    });
  },
);

it("uses value without onchain data and leaves the fiat tooltip optional", () => {
  const data = { value: "20000000000", indexer: { blockHeight: 0 } };
  expect(render(data)).toEqual({
    post: "20000000000 at 0",
    referendum: "20000000000 at 0 fiat",
    request: "2 DOT",
  });
  expect(
    renderToStaticMarkup(<ReferendumPostItemTitleValue data={data} />),
  ).toBe("20000000000 at 0");
});

it("does not use treasuryInfo on a non-treasury post", () => {
  const onchainData = { ...batch, treasuryInfo: { amount: "123" } };
  expect(render({ onchainData })).toEqual({
    post: "12,13",
    referendum: "12,13 fiat",
    request: "12,13",
  });
});

it("keeps method and placeholder fallbacks separate when both lists are empty", () => {
  const onchainData = { ...batch, allSpends: [], allFundBounties: [] };
  expect(render({ onchainData, value: null })).toEqual({
    post: "batch",
    referendum: "batch",
    request: "--",
  });
  expect(render({})).toEqual({ post: "", referendum: "", request: "--" });
});
