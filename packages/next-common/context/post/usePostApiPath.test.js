import { describe, expect, it } from "vitest";
import { detailPageCategory } from "next-common/utils/consts/business/category";
import resolvePostApiPath from "./resolvePostApiPath";

describe("resolvePostApiPath", () => {
  it("prefers an explicit post resource", () => {
    expect(resolvePostApiPath({ apiPath: "motions" })).toBe("motions");
  });

  it("keeps legacy detail type mapping for other pages", () => {
    const cases = [[detailPageCategory.PA_POST, "polkassembly-discussions"]];

    for (const [detailType, apiPath] of cases) {
      expect(resolvePostApiPath(null, detailType)).toBe(apiPath);
    }
  });

  it("requires a resource for Alliance announcements", () => {
    expect(() =>
      resolvePostApiPath(null, detailPageCategory.ALLIANCE_ANNOUNCEMENT),
    ).toThrow("Announcement API path must be provided by post resource");
  });

  it.each([
    detailPageCategory.COUNCIL_MOTION,
    detailPageCategory.FINANCIAL_MOTION,
    detailPageCategory.TECH_COMM_MOTION,
    detailPageCategory.ALLIANCE_MOTION,
    detailPageCategory.COMMUNITY_MOTION,
  ])("requires an explicit resource for motion type %s", (detailType) => {
    expect(() => resolvePostApiPath(null, detailType)).toThrow(
      "Motion API path must be provided by post resource",
    );
  });

  it.each([
    detailPageCategory.GOV2_REFERENDUM,
    detailPageCategory.DEMOCRACY_REFERENDUM,
    detailPageCategory.FELLOWSHIP_REFERENDUM,
    detailPageCategory.AMBASSADOR_REFERENDUM,
  ])("requires an explicit resource for referendum type %s", (detailType) => {
    expect(() => resolvePostApiPath(null, detailType)).toThrow(
      "Referendum API path must be provided by post resource",
    );
  });

  it.each([
    detailPageCategory.TREASURY_PROPOSAL,
    detailPageCategory.COMMUNITY_TREASURY_PROPOSAL,
  ])("requires an explicit resource for %s", (type) => {
    expect(() => resolvePostApiPath(null, type)).toThrow(
      "Treasury proposal API path must be provided by post resource",
    );
  });

  it.each([
    detailPageCategory.TREASURY_BOUNTY,
    detailPageCategory.MULTI_ASSET_BOUNTY,
    detailPageCategory.TREASURY_CHILD_BOUNTY,
    detailPageCategory.MULTI_ASSET_CHILD_BOUNTY,
  ])("requires a bounty resource for %s", (type) => {
    expect(() => resolvePostApiPath(null, type)).toThrow(
      "Bounty API path must be provided by post resource",
    );
  });

  it.each([
    detailPageCategory.TREASURY_SPEND,
    detailPageCategory.FELLOWSHIP_TREASURY_SPEND,
  ])("requires a treasury spend resource for %s", (type) => {
    expect(() => resolvePostApiPath(null, type)).toThrow(
      "Treasury spend API path must be provided by post resource",
    );
  });

  it.each([
    detailPageCategory.DEMOCRACY_PROPOSAL,
    detailPageCategory.DEMOCRACY_EXTERNAL,
  ])("requires a democracy proposal resource for %s", (type) => {
    expect(() => resolvePostApiPath(null, type)).toThrow(
      "Democracy proposal API path must be provided by post resource",
    );
  });

  it("requires a resource for treasury tips", () => {
    expect(() =>
      resolvePostApiPath(null, detailPageCategory.TREASURY_TIP),
    ).toThrow("Treasury tip API path must be provided by post resource");
  });

  it("rejects a missing resource outside a detail page", () => {
    expect(() => resolvePostApiPath(null, undefined)).toThrow(
      "Unknown detail page type: undefined",
    );
  });
});
