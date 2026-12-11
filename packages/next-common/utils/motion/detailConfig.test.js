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
      breadcrumb: {
        sectionLabel: "Council",
        listLabel: "Motions",
        listPath: "/council/motions",
      },
      memberTitle: "council",
      membersPath: "/council/members",
      membersLabel: "councilors",
      shareLabel: "Council motion",
    });
    expect(
      getMotionDetailConfig(collectivePallets.communityCouncil),
    ).toMatchObject({
      breadcrumb: {
        sectionLabel: "Community Council",
        listLabel: "Motions",
        listPath: "/community-council/motions",
      },
      membersPath: "/community-council/members",
      membersLabel: "councilors",
      shareLabel: "Community council motion",
      treasuryProposalBasePath: "/community-treasury/proposals",
    });
    expect(
      getMotionDetailConfig(collectivePallets.allianceMotion)
        .showAnnouncementNavigation,
    ).toBe(true);
  });

  it.each([
    [collectivePallets.council, "Council", "Council motion"],
    [collectivePallets.generalCouncil, "Council", "Council motion"],
    [
      collectivePallets.financialCouncil,
      "Financial",
      "Financial council motion",
    ],
    [
      collectivePallets.technicalCommittee,
      "Tech.Comm.",
      "Tech. Comm. motion",
    ],
    [
      collectivePallets.technicalCollective,
      "Tech.Comm.",
      "Tech. Comm. motion",
    ],
    [
      collectivePallets.communityCouncil,
      "Community Council",
      "Community council motion",
    ],
    [collectivePallets.allianceMotion, "Alliance", "Alliance motion"],
  ])(
    "provides display config for %s",
    (pallet, sectionLabel, shareLabel) => {
      const config = getMotionDetailConfig(pallet);

      expect(config.breadcrumb).toMatchObject({ sectionLabel });
      expect(config.shareLabel).toBe(shareLabel);
    },
  );

  it("rejects an unsupported collective pallet", () => {
    expect(() => getMotionDetailConfig("unknown")).toThrow(
      "Unknown motion collective pallet: unknown",
    );
  });
});
