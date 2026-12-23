import { collectivePallets } from "next-common/context/collective";
import createPolkassemblyLink from "next-common/utils/polkassembly/link";
import { detailPageCategory } from "next-common/utils/consts/business/category";

const councilConfig = {
  detailType: detailPageCategory.COUNCIL_MOTION,
  apiPath: "motions",
  getPolkassemblyLink: createPolkassemblyLink(
    "motion",
    (post) => post.motionIndex,
  ),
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
  detailType: detailPageCategory.TECH_COMM_MOTION,
  apiPath: "tech-comm/motions",
  getPolkassemblyLink: createPolkassemblyLink(
    "tech",
    (post) => post.motionIndex,
  ),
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
    detailType: detailPageCategory.FINANCIAL_MOTION,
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
    detailType: detailPageCategory.COMMUNITY_MOTION,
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
    detailType: detailPageCategory.ALLIANCE_MOTION,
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
  if (!Object.hasOwn(motionDetailConfigMap, pallet)) {
    throw new Error(`Unknown motion collective pallet: ${pallet}`);
  }

  return motionDetailConfigMap[pallet];
}
