import { describe, expect, it } from "vitest";
import { detailPageCategory } from "next-common/utils/consts/business/category";
import resolvePostApiPath from "./resolvePostApiPath";

describe("resolvePostApiPath", () => {
  it("prefers an explicit post resource", () => {
    expect(resolvePostApiPath({ apiPath: "motions" })).toBe("motions");
  });

  it.each([
    [detailPageCategory.POST, "posts"],
    [detailPageCategory.PA_POST, "polkassembly-discussions"],
    [detailPageCategory.FELLOWSHIP_APPLICATION, "fellowship/applications"],
    [detailPageCategory.FELLOWSHIP_EVIDENCE, "fellowship/members"],
    [detailPageCategory.FELLOWSHIP_SALARY_CYCLES, "fellowship/salary/cycles"],
    [detailPageCategory.AMBASSADOR_SALARY_CYCLES, "ambassador/salary/cycles"],
    [detailPageCategory.SECRETARY_SALARY_CYCLES, "secretary/salary/cycles"],
    [detailPageCategory.CORETIME_SALES, "coretime/sales"],
  ])("keeps legacy API routing for %s", (type, path) => {
    expect(resolvePostApiPath(null, type)).toBe(path);
  });

  it.each([
    detailPageCategory.COUNCIL_MOTION,
    detailPageCategory.FINANCIAL_MOTION,
    detailPageCategory.TECH_COMM_MOTION,
    detailPageCategory.ALLIANCE_MOTION,
    detailPageCategory.COMMUNITY_MOTION,
    detailPageCategory.ALLIANCE_ANNOUNCEMENT,
    detailPageCategory.GOV2_REFERENDUM,
    detailPageCategory.DEMOCRACY_REFERENDUM,
    detailPageCategory.FELLOWSHIP_REFERENDUM,
    detailPageCategory.AMBASSADOR_REFERENDUM,
    detailPageCategory.TREASURY_PROPOSAL,
    detailPageCategory.COMMUNITY_TREASURY_PROPOSAL,
    detailPageCategory.TREASURY_BOUNTY,
    detailPageCategory.MULTI_ASSET_BOUNTY,
    detailPageCategory.TREASURY_CHILD_BOUNTY,
    detailPageCategory.MULTI_ASSET_CHILD_BOUNTY,
    detailPageCategory.TREASURY_SPEND,
    detailPageCategory.FELLOWSHIP_TREASURY_SPEND,
    detailPageCategory.DEMOCRACY_PROPOSAL,
    detailPageCategory.DEMOCRACY_EXTERNAL,
    detailPageCategory.TREASURY_TIP,
  ])("requires a post resource for %s", (type) => {
    expect(() => resolvePostApiPath(null, type)).toThrow(
      `API path must be provided by post resource for ${type}`,
    );
  });

  it("rejects a missing resource outside a detail page", () => {
    expect(() => resolvePostApiPath(null, undefined)).toThrow(
      "Unknown detail page type: undefined",
    );
  });
});
