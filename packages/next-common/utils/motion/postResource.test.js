import { describe, expect, it } from "vitest";
import { collectivePallets } from "next-common/context/collective";
import { getMotionDetailConfig } from "next-common/utils/motion/detailConfig";
import createMotionPostResource from "./postResource";

describe("createMotionPostResource", () => {
  it.each([
    [collectivePallets.council, "motions", "Council", "Council motion"],
    [
      collectivePallets.financialCouncil,
      "financial-motions",
      "Financial",
      "Financial council motion",
    ],
    [
      collectivePallets.technicalCommittee,
      "tech-comm/motions",
      "Tech.Comm.",
      "Tech. Comm. motion",
    ],
    [
      collectivePallets.communityCouncil,
      "community-council/motions",
      "Community Council",
      "Community council motion",
    ],
    [
      collectivePallets.allianceMotion,
      "alliance/motions",
      "Alliance",
      "Alliance motion",
    ],
  ])(
    "provides capabilities for %s",
    (pallet, apiPath, sectionLabel, shareLabel) => {
      const resource = createMotionPostResource(getMotionDetailConfig(pallet));
      const post = {
        motionIndex: 9,
        title: "Test motion",
        onchainData: { state: "Executed" },
      };

      expect(resource.apiPath).toBe(apiPath);
      expect(
        resource.capabilities.getBreadcrumbs(post, { id: "ignored" }),
      ).toEqual(
        expect.arrayContaining([{ content: sectionLabel }, { content: 9 }]),
      );
      expect(resource.capabilities.getShareText(post)).toBe(
        `[polkadot] ${shareLabel} #9:Test motion`,
      );
      expect(resource.capabilities.getStateArgs(post)).toEqual({ isOk: true });
      const { motion } = resource.capabilities;
      expect(motion.showAnnouncementNavigation).toBe(
        pallet === collectivePallets.allianceMotion,
      );
      expect(motion.getTreasuryProposalLink(0)).toBe(
        pallet === collectivePallets.communityCouncil
          ? "/community-treasury/proposals/0"
          : "/treasury/proposals/0",
      );
    },
  );
});
