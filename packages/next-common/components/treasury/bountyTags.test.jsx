import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import CardHeaderLabel from "./bounty/bountyCardSection/cardHeaderLabel";
import MultiAssetBountyCardHeaderLabel from "./multiAssetBounty/bountyCardSection/cardHeaderLabel";
import ChildBountyList from "../bountyDetailPopup/tabsContent/childBountyList";
import ChildBountiesTable from "../pages/components/bounty/childBountiesTable";
import MultiAssetChildBountiesTable from "../pages/components/multiAssetBounty/childBountiesTable";

vi.mock("@osn/icons/subsquare", () => ({ MenuBounties: () => null }));
vi.mock("next-common/utils", () => ({ cn: () => "", toPrecision: () => 0 }));
vi.mock("next-common/context/chain", () => ({ useChainSettings: () => ({}) }));
vi.mock("next-common/utils/treasury/multiAssetBounty/assetKind", () => ({}));
vi.mock("next-common/utils/viewfuncs", () => ({
  toTreasuryChildBountyListItem: ({ formattedState }) => ({
    state: formattedState,
    status: formattedState ?? "Unknown",
  }),
}));
vi.mock("../dataList", () => ({ default: ({ rows }) => rows }));
vi.mock("../listInfo/kvList", () => ({ default: ({ data }) => data }));
vi.mock("../link", () => ({ default: "a" }));
vi.mock("../styled/anchor", () => ({ default: "a" }));
vi.mock("../pagination", () => ({ default: () => null }));
vi.mock("../postList/postTitle", () => ({ default: () => null }));
vi.mock("../postList/common", () => ({ PostItemAmount: () => null }));
vi.mock("../valueDisplay", () => ({ default: () => null }));
vi.mock("../tooltip", () => ({
  default: ({ content, children }) => <span title={content}>{children}</span>,
}));
vi.mock("../tags/state/styled", () => ({
  StartTag: "start-tag",
  ActiveTag: "active-tag",
  PositiveTag: "positive-tag",
  NegativeTag: "negative-tag",
  ClosedTag: "closed-tag",
  MotionTag: "motion-tag",
  QueueingTag: "queueing-tag",
}));

beforeEach(() => vi.stubGlobal("React", React));
afterEach(() => vi.unstubAllGlobals());

function childBounties(state) {
  return {
    items: [
      {
        index: 0,
        parentBountyId: 1,
        state: "Active",
        onchainData: { state: { state } },
      },
    ],
  };
}

it.each([
  [
    "bounty card state",
    (state) => <CardHeaderLabel data={{ state, status: "Active" }} />,
    "Approved",
    "positive-tag",
    "Vote passed but action not yet executed",
  ],
  [
    "multi-asset bounty card status",
    (status) => (
      <MultiAssetBountyCardHeaderLabel data={{ state: "Active", status }} />
    ),
    "Created",
    "start-tag",
    "Bounty has been created via governance",
  ],
  [
    "formatted child bounty popup state",
    (formattedState) => (
      <ChildBountyList items={[{ formattedState, state: "Active" }]} />
    ),
    "Added",
    "start-tag",
    "Child bounty has been added to the bounty",
  ],
  [
    "on-chain child bounty table state",
    (state) => <ChildBountiesTable childBounties={childBounties(state)} />,
    "CuratorProposed",
    "active-tag",
    "A curator has been proposed for a child bounty",
  ],
])(
  "renders the %s with its tooltip and fallbacks",
  (_, view, state, tag, tooltip) => {
    expect(renderToStaticMarkup(view(state))).toContain(
      `<span title="${tooltip}"><${tag}>${state}</${tag}></span>`,
    );
    expect(renderToStaticMarkup(view("Future"))).toContain(
      "<span><closed-tag>Future</closed-tag></span>",
    );
    expect(renderToStaticMarkup(view())).not.toContain("-tag>");
    expect(renderToStaticMarkup(view(""))).not.toContain("-tag>");
  },
);

it("keeps the multi-asset child bounty tooltip and empty closed tag", () => {
  const render = (state) =>
    renderToStaticMarkup(
      <MultiAssetChildBountiesTable childBounties={childBounties(state)} />,
    );
  const paid = render("Paid");
  expect(paid).toContain("Child bounty payment has been processed");
  expect(paid).toContain("<positive-tag>Paid</positive-tag>");
  expect(render()).toContain("<closed-tag></closed-tag>");
});
