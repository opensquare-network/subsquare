import { describe, expect, it } from "vitest";
import { collectivePallets } from "next-common/context/collective";
import { getMotionDetailConfig } from "next-common/utils/motion/detailConfig";
import getMotionBreadcrumbs from "./breadcrumbs";

describe("getMotionBreadcrumbs", () => {
  it.each([
    [collectivePallets.council, "Council", "Motions", "/council/motions"],
    [
      collectivePallets.generalCouncil,
      "Council",
      "Motions",
      "/council/motions",
    ],
    [
      collectivePallets.financialCouncil,
      "Financial",
      "Motions",
      "/financial-council/motions",
    ],
    [
      collectivePallets.technicalCommittee,
      "Tech.Comm.",
      "Proposals",
      "/techcomm/proposals",
    ],
    [
      collectivePallets.technicalCollective,
      "Tech.Comm.",
      "Proposals",
      "/techcomm/proposals",
    ],
    [
      collectivePallets.communityCouncil,
      "Community Council",
      "Motions",
      "/community-council/motions",
    ],
    [
      collectivePallets.allianceMotion,
      "Alliance",
      "Motions",
      "/alliance/motions",
    ],
  ])(
    "builds breadcrumbs for %s",
    (pallet, sectionLabel, listLabel, listPath) => {
      expect(
        getMotionBreadcrumbs(
          getMotionDetailConfig(pallet),
          { motionIndex: 8 },
          "ignored",
        ),
      ).toEqual([
        { content: sectionLabel },
        { content: listLabel, path: listPath },
        { content: 8 },
      ]);
    },
  );
});
