import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import MaybeEmpty from "../emptyList";
import { expect, it, vi } from "vitest";

let chain = "polkadot";
vi.mock("next-common/context/chain", () => ({ useChain: () => chain }));
vi.mock("next-common/utils/chain", () => ({
  isPolkadotChain: (chain) => chain === "polkadot",
}));
vi.mock("../styled/flex", () => ({ default: "div" }));
vi.mock("./styled", () => ({ ListWrapper: "div" }));
vi.mock("../listTitleBar", () => ({
  default: ({ title, titleExtra }) => (
    <header>
      {title}
      {titleExtra}
    </header>
  ),
}));
vi.mock("../pagination/index.js", () => ({
  default: ({ page }) => `Page ${page}`,
}));
vi.mock("../loading", () => ({ default: () => "Loading" }));
vi.mock("../treasury/spends/polkadotTreasurySpendFilter", () => ({
  default: ({ loading }) => `Polkadot ${loading}`,
}));
vi.mock("../treasury/spends/treasurySpendFilter", () => ({
  default: ({ loading }) => `Standard ${loading}`,
}));
vi.mock("../treasury/childBounties/treasuryChildBountyFilter", () => ({
  default: () => "Filter",
}));
vi.mock("../treasury/proposal/newTreasuryProposal", () => ({
  default: vi.fn(),
}));
vi.mock("../treasury/tip/newTipButton", () => ({ default: vi.fn() }));
vi.mock("next-common/hooks/treasury/useHasTips", () => ({ default: vi.fn() }));
vi.mock("next-common/context/treasury", () => ({ TreasuryProvider: "div" }));
vi.mock("next-common/context/treasury/approvals", () => ({
  TreasuryApprovalsProvider: "div",
}));

const lists = [
  ["communityCouncilMotionsPostList", "No community motions found"],
  [
    "communityTreasuryProposalsPostList",
    "No community treasury proposals found",
  ],
  ["councilMotionsPostList", "No council motions found"],
  ["democracyExternalProposalsPostList", "No external proposals found"],
  ["democracyPublicProposalsPostList", "No public proposals found"],
  ["discussionPostList", "No discussions yet"],
  ["fellowshipApplicationPostList", "No Fellowship applications found"],
  ["fellowshipTreasurySpendsPostList", "No Fellowship treasury spends found"],
  ["financialCouncilMotionPostList", "No financial motions found"],
  ["multiAssetBountiesPostList", "No multi-asset bounties found"],
  ["multiAssetChildBountiesPostList", "No multi-asset child bounties found"],
  ["polkassemblyDiscussionPostList", "No Polkassembly discussions found"],
  ["techCommProposalsPostList", "No Technical Committee proposals found"],
  ["treasuryChildBountiesPostList", "No child bounties found"],
  ["treasuryProposalsPostList", "No treasury proposals found"],
  ["treasurySpendsPostList", "No treasury spends found"],
  ["treasuryTipsPostList", "No tips found"],
  ["treasyrybountiesPostList", "No bounties found"],
];

const referendaLists = [
  "ambassadorReferendaPostList",
  "democracyReferendaPostList",
  "fellowshipReferendaPostList",
  "referendaPostList",
];

for (const name of [...lists.map(([name]) => name), ...referendaLists]) {
  vi.doMock(`./${name}/postItem`, () => ({
    default: ({ data }) => data.title,
  }));
}

it("uses a neutral fallback and preserves product names in explicit messages", () => {
  expect(renderToStaticMarkup(<MaybeEmpty />)).toContain("No data available");
  const html = renderToStaticMarkup(
    <MaybeEmpty message="No OpenGov activity yet" />,
  );
  expect(html).toContain("No OpenGov activity yet");
  expect(html).not.toContain("lowercase");
});

it.each([
  ["treasuryChildBountiesPostList", "No child bounties match your filters"],
  [
    "multiAssetChildBountiesPostList",
    "No multi-asset child bounties match your filters",
  ],
  ["treasurySpendsPostList", "No treasury spends match your filters"],
])(
  "%s distinguishes unmatched filters from an empty list",
  async (name, message) => {
    const { default: List } = await import(`./${name}/index.jsx`);
    expect(renderToStaticMarkup(<List items={[]} filtered />)).toContain(
      message,
    );
  },
);

it("offers a retry when a spend lookup fails", async () => {
  const { default: Spends } = await import("./treasurySpendsPostList");
  const html = renderToStaticMarkup(
    <Spends items={[]} retry={vi.fn()} filtered />,
  );
  expect(html).toContain("Failed to load treasury spends");
  expect(html).toContain("Retry");
  expect(html).not.toContain("match your filters");
});

it.each(referendaLists)(
  "%s distinguishes empty lists from unmatched filters",
  async (name) => {
    const { default: List } = await import(`./${name}/index.jsx`);
    const render = (props) =>
      renderToStaticMarkup(
        <List items={[]} pagination={{ page: 2 }} {...props} />,
      );

    expect(render()).toContain("No referenda found");
    const filtered = render({ filtered: true });
    expect(filtered).toContain("No referenda match your filters");
    expect(filtered).toContain("Page 2");
    expect(filtered).not.toContain("No current");

    const populated = render({
      filtered: true,
      items: [{ title: "Proposal" }],
    });
    expect(populated).toContain("ProposalPage 2");
    expect(populated).not.toContain("No referenda");
  },
);

it.each(lists)(
  "%s keeps its empty label and pagination",
  async (name, label) => {
    const { default: List } = await import(`./${name}/index.jsx`);
    const html = renderToStaticMarkup(
      <List items={[]} pagination={{ page: 2 }} />,
    );
    expect(html).toContain("<header>List");
    expect(html).toContain(label);
    expect(html).toContain("Page 2");
  },
);

it.each([
  ["polkadot", "Polkadot"],
  ["kusama", "Standard"],
])(
  "keeps the %s spend filter and existing rows while reloading",
  async (network, filter) => {
    chain = network;
    const { default: Spends } = await import("./treasurySpendsPostList");
    const render = (items) =>
      renderToStaticMarkup(
        <Spends loading items={items} pagination={{ page: 3 }} />,
      );
    const initial = render([]);
    expect(initial).toContain(`${filter} true`);
    expect(initial).toContain("Loading");
    expect(initial).not.toContain("Page 3");
    expect(initial).not.toContain("No treasury spends found");
    const refresh = render([{ title: "Spend" }]);
    expect(refresh).toContain("SpendPage 3");
    expect(refresh).not.toContain("Loading");
  },
);
