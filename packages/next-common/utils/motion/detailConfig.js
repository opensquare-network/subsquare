import { collectivePallets } from "next-common/context/collective";

const councilConfig = {
  apiPath: "motions",
  memberTitle: "council",
  membersPath: "/council/members",
  membersLabel: "councilors",
  treasuryProposalBasePath: "/treasury/proposals",
};

const techCommConfig = {
  apiPath: "tech-comm/motions",
  memberTitle: "tech.comm.",
  membersPath: "/techcomm/members",
  membersLabel: "members",
  treasuryProposalBasePath: "/treasury/proposals",
};

const motionDetailConfigMap = {
  [collectivePallets.council]: councilConfig,
  [collectivePallets.generalCouncil]: councilConfig,
  [collectivePallets.financialCouncil]: {
    apiPath: "financial-motions",
    memberTitle: "collective",
    treasuryProposalBasePath: "/treasury/proposals",
  },
  [collectivePallets.technicalCommittee]: techCommConfig,
  [collectivePallets.technicalCollective]: techCommConfig,
  [collectivePallets.communityCouncil]: {
    apiPath: "community-council/motions",
    memberTitle: "collective",
    membersPath: "/community-council/members",
    membersLabel: "councilors",
    treasuryProposalBasePath: "/community-treasury/proposals",
  },
  [collectivePallets.allianceMotion]: {
    apiPath: "alliance/motions",
    memberTitle: "collective",
    showAnnouncementNavigation: true,
    treasuryProposalBasePath: "/treasury/proposals",
  },
};

export function getMotionDetailConfig(pallet) {
  const config = motionDetailConfigMap[pallet];
  if (!config) {
    throw new Error(`Unknown motion collective pallet: ${pallet}`);
  }

  return config;
}
