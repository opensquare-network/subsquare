import { collectivePallets } from "next-common/context/collective";

const councilConfig = {
  apiPath: "motions",
  breadcrumb: {
    sectionLabel: "Council",
    listLabel: "Motions",
    listPath: "/council/motions",
  },
  memberTitle: "council",
  membersPath: "/council/members",
  membersLabel: "councilors",
  shareLabel: "Council motion",
  treasuryProposalBasePath: "/treasury/proposals",
};

const techCommConfig = {
  apiPath: "tech-comm/motions",
  breadcrumb: {
    sectionLabel: "Tech.Comm.",
    listLabel: "Proposals",
    listPath: "/techcomm/proposals",
  },
  memberTitle: "tech.comm.",
  membersPath: "/techcomm/members",
  membersLabel: "members",
  shareLabel: "Tech. Comm. motion",
  treasuryProposalBasePath: "/treasury/proposals",
};

const motionDetailConfigMap = {
  [collectivePallets.council]: councilConfig,
  [collectivePallets.generalCouncil]: councilConfig,
  [collectivePallets.financialCouncil]: {
    apiPath: "financial-motions",
    breadcrumb: {
      sectionLabel: "Financial",
      listLabel: "Motions",
      listPath: "/financial-council/motions",
    },
    memberTitle: "collective",
    shareLabel: "Financial council motion",
    treasuryProposalBasePath: "/treasury/proposals",
  },
  [collectivePallets.technicalCommittee]: techCommConfig,
  [collectivePallets.technicalCollective]: techCommConfig,
  [collectivePallets.communityCouncil]: {
    apiPath: "community-council/motions",
    breadcrumb: {
      sectionLabel: "Community Council",
      listLabel: "Motions",
      listPath: "/community-council/motions",
    },
    memberTitle: "collective",
    membersPath: "/community-council/members",
    membersLabel: "councilors",
    shareLabel: "Community council motion",
    treasuryProposalBasePath: "/community-treasury/proposals",
  },
  [collectivePallets.allianceMotion]: {
    apiPath: "alliance/motions",
    breadcrumb: {
      sectionLabel: "Alliance",
      listLabel: "Motions",
      listPath: "/alliance/motions",
    },
    memberTitle: "collective",
    shareLabel: "Alliance motion",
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
