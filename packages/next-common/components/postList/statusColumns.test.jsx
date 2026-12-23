import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useRecentProposalDemocracy } from "../overview/recentProposals/democracy";
import { useRecentProposalReferenda } from "../overview/recentProposals/referenda";
import { useRecentProposalFellowship } from "../overview/recentProposals/fellowship";
import { useRecentProposalDiscussions } from "../overview/recentProposals/discussions";
import { useRecentProposalTreasury } from "../overview/recentProposals/treasury";
import { useRecentProposalCommunityTreasury } from "../overview/recentProposals/communityTreasury";
import { useRecentProposalFellowshipTreasury } from "../overview/recentProposals/fellowshipTreasury";
import { useDemocracyTableItems } from "../myDeposits/democracy";
import { useReferendaTableItems } from "../myDeposits/referenda";
import { useFellowshipTableItems } from "../myDeposits/fellowship";
import { useDepositTreasuryProposalsTab } from "../myDeposits/treasury/proposals";
import { useDepositTreasuryBountiesTab } from "../myDeposits/treasury/bounties";
import { useDepositTreasuryTipsTab } from "../myDeposits/treasury/tips";
import ProfileTreasuryCommonTable from "../profile/treasury/table";

vi.mock("next-common/context/page", () => ({
  usePageProps: () => ({ recentProposals: {} }),
}));
vi.mock("next-common/context/chain", () => ({
  useChain: () => "polkadot",
  useChainSettings: () => ({}),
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
  getDemocracyMenu: () => ({
    items: [
      { value: "referenda" },
      { value: "democracyProposals" },
      { value: "democracyExternals" },
    ],
  }),
}));
vi.mock("next-common/utils/consts/menu/common", () => ({
  discussionsMenu: {},
}));
vi.mock("next-common/utils/consts/menu/treasury", () => ({
  getTreasuryMenu: () => ({
    items: ["proposals", "spends", "bounties", "child-bounties", "tips"].map(
      (value) => ({ value }),
    ),
  }),
}));
vi.mock("next-common/utils/consts/menu/communityTreasury", () => ({
  Names: {},
  getCommunityTreasuryMenu: () => ({ items: [{ value: "proposals" }] }),
}));
vi.mock("@osn/icons/subsquare", () => ({ MenuTreasury: "span" }));
vi.mock("next-common/services/url", () => ({ overviewApi: {} }));
vi.mock("next-common/services/nextApi", () => ({ backendApi: {} }));
vi.mock("next-common/services/overview/RFCs", () => ({}));
vi.mock("next-common/utils/post", () => ({ getTitle: (item) => item.title }));
vi.mock("next-common/utils/constants", () => ({
  CHAIN: "polkadot",
  EmptyList: {},
}));
vi.mock("next-common/utils/consts/settings", () => ({}));
vi.mock("next-common/utils", () => ({}));
vi.mock("next-common/utils/viewfuncs/formatTimeAgo", () => ({}));
vi.mock("next-common/lib/dynamic/popup", () => ({ default: () => null }));
vi.mock("../myDeposits/referenda/fetchAndPopulateDetail", () => ({
  fetchAndPopulateDetail: vi.fn(),
}));
vi.mock("../myDeposits/referenda/useSubReferendumInfo", () => ({}));
vi.mock("../myDeposits/undoButton", () => ({}));
vi.mock("../tags/checkable", () => ({}));
vi.mock("../profile/useProfileAddress", () => ({}));
vi.mock("../dataList", () => ({}));
vi.mock("../pagination", () => ({}));
vi.mock("../gov2/trackTag", () => ({}));
vi.mock("./postTitle", () => ({ default: "a" }));
vi.mock("./votesSummaryBar", () => ({
  TokenVotesSummary: () => null,
  VoteCountSummary: () => null,
}));
vi.mock("./treasuryAllSpends", () => ({}));
vi.mock("../styled/flex", () => ({}));
vi.mock("../valueDisplay", () => ({}));
vi.mock("../link", () => ({}));
vi.mock("../tooltip", () => ({
  default: ({ content, children }) => <span title={content}>{children}</span>,
}));
vi.mock("../tags/state/styled", () => ({
  ActiveTag: "b",
  ClosedTag: "i",
  NegativeTag: "del",
  PositiveTag: "ins",
  StartTag: "u",
  QueueingTag: "em",
  MotionTag: "s",
}));

beforeEach(() => vi.stubGlobal("React", React));
afterEach(() => vi.unstubAllGlobals());

function readHook(useItems) {
  let result;
  function Probe() {
    result = useItems();
    return null;
  }
  renderToStaticMarkup(<Probe />);
  return result;
}

function status(columns, row) {
  const column = columns.find(({ name }) => name === "Status");
  expect(column.className).toBe("text-right w-[120px]");
  return renderToStaticMarkup(column.cellRender(row));
}

it.each([
  [
    "referenda",
    useRecentProposalReferenda,
    useReferendaTableItems,
    "/referenda/0",
  ],
  [
    "fellowshipReferenda",
    useRecentProposalFellowship,
    useFellowshipTableItems,
    "/fellowship/referenda/0",
  ],
])(
  "preserves %s status precedence, execution results, links and refund actions",
  (pallet, overview, deposits, link) => {
    const [item] = readHook(overview).items;
    const tabs = readHook(deposits);
    expect(tabs).toHaveLength(2);
    for (const tab of tabs) {
      expect(
        tab.columns.at(-1).cellRender({ referendumIndex: 0 }).props,
      ).toMatchObject({ pallet, referendumIndex: 0 });
    }
    for (const { columns, formatter } of [item, ...tabs]) {
      const row = formatter({
        referendumIndex: 0,
        onchainData: { state: { name: "Submitted" } },
      });
      expect(columns[0].cellRender(row).props.href).toBe(link);
      for (const state of [undefined, null, "Deciding"]) {
        expect(status(columns, { ...row, state })).toContain(
          "<u>Submitted</u>",
        );
      }
      expect(
        status(columns, {
          ...row,
          state: { state: "Deciding", name: "Queueing" },
        }),
      ).toContain("<b>Deciding</b>");
      for (const [result, tag] of [
        [{ ok: null }, "ins"],
        [{ err: "module" }, "del"],
      ]) {
        expect(
          status(columns, {
            ...row,
            state: { name: "Executed", args: { result } },
          }),
        ).toContain(`<${tag}>Executed</${tag}>`);
      }
      expect(status(columns, { state: { name: "Submitted" } })).toBe("");
    }
  },
);

it("keeps Democracy referendum, public and external proposal labels separate", () => {
  const [referendum, proposal, external] = readHook(
    useRecentProposalDemocracy,
  ).items;
  expect(status(referendum.columns, { status: "Passed" })).toContain(
    "Vote passed successfully",
  );
  for (const item of [proposal, ...readHook(useDemocracyTableItems)]) {
    expect(status(item.columns, { status: "Tabled" })).toContain(
      "scheduled for voting",
    );
  }
  expect(status(external.columns, { status: "Tabled" })).toContain(
    "scheduled for decision",
  );
});

it.each([
  [
    "proposals",
    "Proposed",
    "Submitted and waiting",
    useDepositTreasuryProposalsTab,
  ],
  ["spends", "Paid", "Funds have been disbursed"],
  [
    "bounties",
    "Funded",
    "Bounty has been granted",
    useDepositTreasuryBountiesTab,
  ],
  ["child-bounties", "Added", "Child bounty has been added"],
  [
    "tips",
    { state: "Tipping", tipsCount: 0 },
    "<b>Tipping (0)</b>",
    useDepositTreasuryTipsTab,
  ],
])(
  "renders %s in overview, deposits and profile, retaining empty profile tags",
  (type, state, expected, deposit) => {
    const { columns, formatter } = ProfileTreasuryCommonTable({ type }).props;
    expect(status(columns, formatter("polkadot", { state }))).toContain(
      expected,
    );
    expect(status(columns, {})).toBe("<span><i></i></span>");
    const items = readHook(useRecentProposalTreasury).items.filter(
      (item) => item.value === type,
    );
    expect(items).toHaveLength(1);
    if (deposit) items.push(readHook(deposit));
    if (type === "proposals")
      items.push(...readHook(useRecentProposalCommunityTreasury).items);
    if (type === "spends")
      items.push(...readHook(useRecentProposalFellowshipTreasury).items);
    for (const item of items) {
      expect(status(item.columns, item.formatter({ state }))).toContain(
        expected,
      );
      expect(status(item.columns, {})).toBe("");
    }
  },
);

it("keeps an untitled discussion status column and plain fallback tag", () => {
  const [item] = readHook(useRecentProposalDiscussions).items;
  const column = item.columns.at(-1);
  expect(column.name).toBe("");
  expect(column.cellRender({})).toBeNull();
  expect(renderToStaticMarkup(column.cellRender({ status: "Closed" }))).toBe(
    "<i>Closed</i>",
  );
});
