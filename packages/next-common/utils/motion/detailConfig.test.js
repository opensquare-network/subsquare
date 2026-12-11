import { describe, expect, it } from "vitest";
import { collectivePallets } from "next-common/context/collective";
import { getMotionDetailConfig } from "./detailConfig";

describe("getMotionDetailConfig", () => {
  it.each([
    [collectivePallets.council, "motions"],
    [collectivePallets.generalCouncil, "motions"],
    [collectivePallets.financialCouncil, "financial-motions"],
    [collectivePallets.technicalCommittee, "tech-comm/motions"],
    [collectivePallets.technicalCollective, "tech-comm/motions"],
    [collectivePallets.communityCouncil, "community-council/motions"],
    [collectivePallets.allianceMotion, "alliance/motions"],
  ])("maps %s to its API path", (pallet, apiPath) => {
    expect(getMotionDetailConfig(pallet).apiPath).toBe(apiPath);
  });

  it("provides motion-specific display capabilities", () => {
    expect(getMotionDetailConfig(collectivePallets.council)).toMatchObject({
      memberTitle: "council",
      membersPath: "/council/members",
      membersLabel: "councilors",
    });
    expect(
      getMotionDetailConfig(collectivePallets.communityCouncil),
    ).toMatchObject({
      membersPath: "/community-council/members",
      membersLabel: "councilors",
      treasuryProposalBasePath: "/community-treasury/proposals",
    });
    expect(
      getMotionDetailConfig(collectivePallets.allianceMotion)
        .showAnnouncementNavigation,
    ).toBe(true);
  });

  it("rejects an unsupported collective pallet", () => {
    expect(() => getMotionDetailConfig("unknown")).toThrow(
      "Unknown motion collective pallet: unknown",
    );
  });
});
