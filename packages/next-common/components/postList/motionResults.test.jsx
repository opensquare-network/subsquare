import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import getMotionStatusColumn from "../overview/recentProposals/columns/motionStatus";
import Council from "./councilMotionsPostList/postItem";
import FinancialCouncil from "./financialCouncilMotionPostList/postItem";
import CommunityCouncil from "./communityCouncilMotionsPostList/postItem";
import TechnicalCommittee from "./techCommProposalsPostList/postItem";
import Alliance from "../../../collectives-next/components/postList/allianceMotionsPostList/postItem";

vi.mock("./styled", () => ({
  Wrapper: React.Fragment,
  ContentWrapper: React.Fragment,
  HeadWrapper: () => null,
  FooterWrapper: React.Fragment,
  Footer: () => null,
}));
vi.mock("./common", () => ({
  PostItemLayout: ({ status }) => status,
  PostItemTitle: "span",
  PostItemProposalMethod: "span",
  PostItemUser: "span",
  PostItemTime: "span",
  PostItemCommentCount: "span",
  PostItemLabel: "span",
  PostItemMalicious: "span",
  PostItemAISummary: "span",
  PostItemTreasuryTag: "span",
  PostItemDemocracyTag: "span",
  PostItemBanner: () => null,
}));
vi.mock("../motionElapse", () => ({ default: "span" }));
vi.mock("../styled/layout/divider", () => ({ default: () => null }));
vi.mock("../tooltip", () => ({ default: ({ content }) => content }));

beforeEach(() => vi.stubGlobal("React", React));
afterEach(() => vi.unstubAllGlobals());

const success = "Vote passed and action taken";
const failure = "Vote passed but call executed with error";
const timeline = [{ method: "Executed", args: { dispatchResult: false } }];

it.each([
  ["Council", Council],
  ["Financial Council", FinancialCouncil],
  ["Community Council", CommunityCouncil],
  ["Technical Committee", TechnicalCommittee],
  ["Alliance", Alliance],
])("matches the overview execution tooltip in the %s list", (_, Row) => {
  const executed = (result) => ({ state: "Executed", data: [null, result] });
  for (const [onchainData, expected] of [
    [{ state: executed({ ok: null }), timeline }, success],
    [{ state: executed({ err: "Module" }) }, failure],
    [{ state: "Executed", timeline }, failure],
    [{ timeline }, failure],
    [{}, success],
  ]) {
    const data = { status: "Executed", state: "Executed", onchainData };
    const overview = getMotionStatusColumn().cellRender(data);
    expect(renderToStaticMarkup(overview)).toBe(expected);
    expect(renderToStaticMarkup(<Row data={data} />)).toBe(expected);
  }
});
