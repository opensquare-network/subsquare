import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useRecentProposalDemocracy } from "./democracy";
import { useRecentProposalFellowship } from "./fellowship";
import { useRecentProposalReferenda } from "./referenda";
import { useChainSettings } from "next-common/context/chain";
import ValueDisplay from "next-common/components/valueDisplay";
import Progress from "next-common/components/referenda/voteBar/barProgress";

vi.mock("next-common/context/page", () => ({
  usePageProps: () => ({ recentProposals: {} }),
}));
vi.mock("next-common/context/chain", () => ({
  useChainSettings: vi.fn((height) =>
    height === 0
      ? { symbol: "OLD", decimals: 12 }
      : { symbol: "DOT", decimals: 10 },
  ),
}));
vi.mock("next-common/utils/consts/menu/referenda", () => ({
  getReferendaMenu: () => ({ items: [{ value: "all" }] }),
}));
vi.mock("next-common/utils/consts/menu/fellowship", () => ({
  getFellowshipMenu: () => ({
    items: [{ value: "fellowship-referenda", items: [{ value: "all" }] }],
  }),
}));
vi.mock("next-common/utils/consts/menu/democracy", () => ({
  getDemocracyMenu: () => ({ items: [{ value: "referenda" }] }),
}));
vi.mock("next-common/services/url", () => ({ overviewApi: {} }));
vi.mock("next-common/utils/constants", () => ({ CHAIN: "polkadot" }));
vi.mock("next-common/utils/consts/settings", () => ({}));
vi.mock("next-common/utils/post", () => ({}));
vi.mock("next-common/utils/viewfuncs", () => ({}));
vi.mock("next-common/utils/viewfuncs/formatTimeAgo", () => ({}));
vi.mock("next-common/components/gov2/trackTag", () => ({}));
vi.mock("next-common/components/postList/postTitle", () => ({}));
vi.mock("next-common/components/postList/treasuryAllSpends", () => ({}));
vi.mock("next-common/components/link", () => ({}));
vi.mock("next-common/components/styled/flex", () => ({ default: "div" }));
vi.mock("next-common/components/tags/state/styled", () => ({
  ActiveTag: "b",
  ClosedTag: "i",
  NegativeTag: "del",
  PositiveTag: "ins",
  StartTag: "u",
  QueueingTag: "em",
}));
vi.mock("next-common/components/tooltip", () => ({
  default: ({ content, children }) => (
    <>
      {content}
      {children}
    </>
  ),
}));
vi.mock("next-common/components/valueDisplay", () => ({
  default: vi.fn(() => null),
}));
vi.mock("next-common/components/referenda/voteBar/barProgress", () => ({
  default: vi.fn(() => null),
}));

beforeEach(() => vi.stubGlobal("React", React));
afterEach(() => {
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

function render(useMenu, data) {
  function Cell() {
    const column = useMenu().items[0].columns.find(
      ({ name }) => name === "Vote Summary",
    );
    return column.cellRender(data) ?? null;
  }
  return renderToStaticMarkup(<Cell />);
}

it.each([
  { name: "OpenGov", menu: useRecentProposalReferenda },
  { name: "Democracy", menu: useRecentProposalDemocracy },
])("uses the post block and direct tally in $name", ({ menu }) => {
  const tally = { ayes: "9007199254740993", nays: "3002399751580331" };
  const html = render(menu, {
    indexer: { blockHeight: 0 },
    onchainData: {
      indexer: { blockHeight: 25 },
      tally,
      info: { tally: { ayes: 0 } },
    },
  });
  expect(useChainSettings).toHaveBeenCalledWith(0);
  expect(ValueDisplay.mock.calls.map(([props]) => props)).toEqual([
    { value: "9007.199254740993", symbol: "OLD", showTooltip: false },
    { value: "3002.399751580331", symbol: "OLD", showTooltip: false },
  ]);
  expect(html).toContain("(75%)");
  expect(html).toContain("(25%)");
  expect(Progress.mock.calls[0][0]).toMatchObject({
    tally,
    thin: true,
    gap: 0,
  });
});

it("reads nested tally and uses default settings without a top-level indexer", () => {
  const html = render(useRecentProposalDemocracy, {
    onchainData: {
      indexer: { blockHeight: 0 },
      tally: null,
      info: { tally: { ayes: "10000000000" } },
    },
  });
  expect(useChainSettings).toHaveBeenCalledWith(undefined);
  expect(ValueDisplay.mock.calls[0][0]).toMatchObject({
    value: "1",
    symbol: "DOT",
  });
  expect(html).toContain("(100%)");
  expect(html).toContain("(0%)");
});

it("keeps raw fellowship counts without a currency and rounds percentages", () => {
  const html = render(useRecentProposalFellowship, {
    indexer: { blockHeight: 0 },
    onchainData: { info: { tally: { ayes: 1, nays: 2 } } },
  });
  expect(
    ValueDisplay.mock.calls.map(([{ value, symbol }]) => [value, symbol]),
  ).toEqual([
    [1, undefined],
    [2, undefined],
  ]);
  expect(useChainSettings).not.toHaveBeenCalled();
  expect(html).toContain("(33.3%)");
  expect(html).toContain("(66.7%)");
});

it("leaves the cell empty without a tally and splits zero votes evenly", () => {
  expect(render(useRecentProposalReferenda, {})).toBe("");
  expect(Progress).not.toHaveBeenCalled();
  const html = render(useRecentProposalFellowship, {
    onchainData: { tally: {} },
  });
  expect(html.match(/\(50%\)/g)).toHaveLength(2);
  expect(ValueDisplay.mock.calls.map(([{ value }]) => value)).toEqual([0, 0]);
});
