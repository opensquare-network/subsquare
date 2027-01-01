import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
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
  ["communityCouncilMotionsPostList", "Community Motions"],
  ["communityTreasuryProposalsPostList", "Community Treasury Proposals"],
  ["councilMotionsPostList", "Council Motions"],
  ["democracyExternalProposalsPostList", "Democracy External Proposals"],
  ["democracyPublicProposalsPostList", "Democracy Public Proposals"],
  ["discussionPostList", "Discussions"],
  ["fellowshipApplicationPostList", "Fellowship Applications"],
  ["fellowshipTreasurySpendsPostList", "Fellowship Treasury Spends"],
  ["financialCouncilMotionPostList", "Financial Motions"],
  ["multiAssetBountiesPostList", "Multi-Asset Bounties"],
  ["multiAssetChildBountiesPostList", "Multi-Asset Child Bounties"],
  ["polkassemblyDiscussionPostList", "Polkassembly Discussions"],
  ["techCommProposalsPostList", "Tech. Comm. Proposals"],
  ["treasuryChildBountiesPostList", "Treasury Child Bounties"],
  ["treasuryProposalsPostList", "Treasury Proposals"],
  ["treasurySpendsPostList", "Treasury Spends"],
  ["treasuryTipsPostList", "Tips"],
  ["treasyrybountiesPostList", "Treasury Bounties"],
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
    expect(html).toContain(
      `No current <span style="text-transform:lowercase">${label}</span>`,
    );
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
    expect(initial).not.toContain("No current");
    const refresh = render([{ title: "Spend" }]);
    expect(refresh).toContain("SpendPage 3");
    expect(refresh).not.toContain("Loading");
  },
);
