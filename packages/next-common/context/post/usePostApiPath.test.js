import { describe, expect, it } from "vitest";
import { detailPageCategory } from "next-common/utils/consts/business/category";
import resolvePostApiPath from "./resolvePostApiPath";

describe("resolvePostApiPath", () => {
  it("prefers an explicit post resource", () => {
    expect(resolvePostApiPath({ apiPath: "motions" })).toBe("motions");
  });

  it("keeps legacy detail type mapping for other pages", () => {
    const cases = [
      [detailPageCategory.GOV2_REFERENDUM, "gov2/referendums"],
      [detailPageCategory.FELLOWSHIP_REFERENDUM, "fellowship/referenda"],
      [detailPageCategory.AMBASSADOR_REFERENDUM, "ambassador/referenda"],
      [detailPageCategory.DEMOCRACY_REFERENDUM, "democracy/referendums"],
      [detailPageCategory.DEMOCRACY_PROPOSAL, "democracy/proposals"],
      [detailPageCategory.DEMOCRACY_EXTERNAL, "democracy/externals"],
      [detailPageCategory.TREASURY_BOUNTY, "treasury/bounties"],
      [detailPageCategory.TREASURY_CHILD_BOUNTY, "treasury/child-bounties"],
      [detailPageCategory.TREASURY_PROPOSAL, "treasury/proposals"],
      [detailPageCategory.TREASURY_TIP, "treasury/tips"],
      [detailPageCategory.TREASURY_SPEND, "treasury/spends"],
      [detailPageCategory.COUNCIL_MOTION, "motions"],
      [detailPageCategory.TECH_COMM_MOTION, "tech-comm/motions"],
      [detailPageCategory.PA_POST, "polkassembly-discussions"],
      [detailPageCategory.ALLIANCE_MOTION, "alliance/motions"],
      [detailPageCategory.ALLIANCE_ANNOUNCEMENT, "alliance/announcements"],
      [detailPageCategory.FINANCIAL_MOTION, "financial-motions"],
      [detailPageCategory.COMMUNITY_MOTION, "community-council/motions"],
    ];

    for (const [detailType, apiPath] of cases) {
      expect(resolvePostApiPath(null, detailType)).toBe(apiPath);
    }
  });

  it("rejects a missing resource outside a detail page", () => {
    expect(() => resolvePostApiPath(null, undefined)).toThrow(
      "Unknown detail page type: undefined",
    );
  });
});
