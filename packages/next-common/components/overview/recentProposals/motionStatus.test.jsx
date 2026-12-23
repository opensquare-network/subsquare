import React from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useRecentProposalFinancialCouncil } from "./financialCouncil";
import { useRecentProposalCouncil } from "./council";
import { useRecentProposalAlliance } from "./alliance";
import { CollectiveTag } from "next-common/components/tags/state/collective";
import businessCategory from "next-common/utils/consts/business/category";

vi.mock("next-common/context/page", () => ({
  usePageProps: () => ({ recentProposals: {} }),
}));
vi.mock("next-common/utils/consts/menu/financialCouncil", () => ({
  Names: {},
  getFinancialCouncilMenu: () => ({ items: [{ value: "financialMotions" }] }),
}));
vi.mock("next-common/utils/consts/menu/council", () => ({
  Names: {},
  getCouncilMenu: () => ({ items: [{ value: "motions" }] }),
}));
vi.mock("next-common/utils/consts/menu/alliance", () => ({
  Names: {},
  getAllianceMenu: () => ({
    items: [{ value: "allianceMotions" }, { value: "allianceAnnouncements" }],
  }),
}));
vi.mock("next-common/services/url", () => ({ overviewApi: {} }));
vi.mock("next-common/utils/viewfuncs", () => ({
  toFinancialMotionsListItem: (data) => data,
}));
vi.mock(
  "next-common/utils/viewfuncs/collective/normalizeCouncilMotionListItem",
  () => ({ default: () => null }),
);
vi.mock("next-common/utils/viewfuncs/alliance/allianceMotion", () => ({
  default: () => null,
}));
vi.mock("next-common/utils/viewfuncs/alliance/allianceAnnouncement", () => ({
  default: () => null,
}));
vi.mock("next-common/components/tags/state/tag", () => ({
  default: () => null,
}));
vi.mock("next-common/components/tags/state/collective", () => ({
  CollectiveTag: () => null,
}));
vi.mock("next-common/components/gov2/trackTag", () => ({}));
vi.mock("next-common/components/postList/postTitle", () => ({}));
vi.mock("next-common/components/postList/votesSummaryBar", () => ({}));
vi.mock("next-common/components/postList/treasuryAllSpends", () => ({}));
vi.mock("next-common/components/styled/flex", () => ({}));
vi.mock("next-common/components/valueDisplay", () => ({}));
vi.mock("next-common/components/link", () => ({}));
vi.mock("next-common/utils", () => ({}));
vi.mock("next-common/utils/constants", () => ({ CHAIN: "acala" }));
vi.mock("next-common/utils/consts/settings", () => ({}));
vi.mock("next-common/utils/viewfuncs/formatTimeAgo", () => ({}));
vi.mock("next-common/context/chain", () => ({}));

beforeEach(() => vi.stubGlobal("React", React));
afterEach(() => vi.unstubAllGlobals());

function render(menu, data, tab = 0) {
  return menu.items[tab].columns.at(-1).cellRender(data);
}

it("renders Financial Council voting through the motion tag without a page category", () => {
  const menu = useRecentProposalFinancialCouncil();
  const tag = render(menu, { status: "Voting (3)" });
  expect(tag.type).toBe(CollectiveTag);
  expect(tag.props.state).toBe("Voting (3)");
  expect(render(menu, {})).toBeFalsy();
});

it.each([
  [{ err: "Module" }, false],
  [{ ok: null }, true],
  [false, false],
])(
  "reads the execution result %j before the flattened motion state",
  (result, isOk) => {
    const tag = render(useRecentProposalCouncil(), {
      status: "Executed",
      state: "Executed",
      onchainData: { state: { state: "Executed", data: [null, result] } },
    });
    expect(tag.props.args).toEqual({ isOk });
  },
);

it("preserves legacy string results and timeline evidence without treating announcements as motions", () => {
  const menu = useRecentProposalAlliance();
  const row = { status: "Executed", state: "Executed" };
  expect(render(menu, row).props.args).toEqual({ isOk: true });
  const timeline = [{ method: "Executed", args: { dispatchResult: false } }];
  expect(
    render(menu, { ...row, onchainData: { timeline } }).props.args,
  ).toEqual({ isOk: false });
  expect(render(menu, { status: "Announced" }, 1).props.category).toBe(
    businessCategory.allianceAnnouncements,
  );
});
