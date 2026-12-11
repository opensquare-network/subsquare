import { describe, expect, it } from "vitest";
import { collectivePallets } from "next-common/context/collective";
import { getMotionDetailConfig } from "next-common/utils/motion/detailConfig";
import { getShare2SNStext } from "./share";

describe("getShare2SNStext motion display config", () => {
  it.each([
    [collectivePallets.council, "Council motion"],
    [collectivePallets.generalCouncil, "Council motion"],
    [collectivePallets.financialCouncil, "Financial council motion"],
    [collectivePallets.technicalCommittee, "Tech. Comm. motion"],
    [collectivePallets.technicalCollective, "Tech. Comm. motion"],
    [collectivePallets.communityCouncil, "Community council motion"],
    [collectivePallets.allianceMotion, "Alliance motion"],
  ])("formats the %s share category", (pallet, shareLabel) => {
    const post = { motionIndex: 12, title: "Test motion" };

    expect(
      getShare2SNStext(
        post,
        undefined,
        {
          index: post.motionIndex,
          label: getMotionDetailConfig(pallet).shareLabel,
        },
      ),
    ).toBe(`[polkadot] ${shareLabel} #12:Test motion`);
  });

  it("keeps the detail type fallback for non-motion pages", () => {
    expect(
      getShare2SNStext(
        { proposalIndex: 3, title: "Test proposal" },
        "treasury/proposals",
      ),
    ).toBe("[polkadot] Treasury proposal #3:Test proposal");
  });
});
