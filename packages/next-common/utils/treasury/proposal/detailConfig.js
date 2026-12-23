import { detailPageCategory } from "next-common/utils/consts/business/category";
import treasuryPallets from "../pallets";
import createPolkassemblyLink from "next-common/utils/polkassembly/link";
import {
  communityMotionBaseUrl,
  communityTreasuryProposalBaseUrl,
  councilMotionBaseUrl,
  treasuryProposalBaseUrl,
} from "next-common/utils/postBaseUrl";

const configs = {
  [treasuryPallets.standard]: {
    detailType: detailPageCategory.TREASURY_PROPOSAL,
    apiPath: "treasury/proposals",
    getPolkassemblyLink: createPolkassemblyLink(
      "treasury",
      (post) => post.proposalIndex,
    ),
    sectionLabel: "Treasury",
    listPath: treasuryProposalBaseUrl,
    motionBasePath: councilMotionBaseUrl,
    navigation: "referendum",
    useProposalTitleFallback: true,
    stopOnApproval: true,
    shareLabel: "Treasury proposal",
  },
  [treasuryPallets.community]: {
    detailType: detailPageCategory.COMMUNITY_TREASURY_PROPOSAL,
    apiPath: "community-treasury/proposals",
    sectionLabel: "Community Treasury",
    listPath: communityTreasuryProposalBaseUrl,
    motionBasePath: communityMotionBaseUrl,
    navigation: "communityMotion",
    useProposalTitleFallback: false,
    shareLabel: null,
    // Community proposals can still be awarded after council approval.
    stopOnApproval: false,
  },
};

export function getTreasuryProposalDetailConfig(pallet) {
  if (!Object.hasOwn(configs, pallet)) {
    throw new Error(`Unknown treasury proposal pallet: ${pallet}`);
  }
  return configs[pallet];
}
