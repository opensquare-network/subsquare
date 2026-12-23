import { isNil } from "lodash-es";

// Proposal endpoints are relative to the SIMA API prefix `sima/`.
export default function getSimaProposalApiPath(post) {
  const { refToPost } = post;
  const postType = refToPost?.postType;

  switch (postType) {
    case "referendaReferendum":
      return "referenda";
    case "fellowshipReferendum":
      return "fellowship/referenda";
    case "treasuryProposal":
      return "treasury/proposals";
    case "treasurySpend":
      return "treasury/spends";
    case "fellowshipTreasurySpend":
      return "fellowship/treasury/spends";
    case "motion":
      return "council/motions";
    case "techCommMotion":
      return "techcomm/proposals";
    case "democracy":
      if (refToPost.externalProposalHash) {
        return "democracy/externals";
      }
      if (!isNil(refToPost.proposalIndex)) {
        return "democracy/proposals";
      }
      if (!isNil(refToPost.referendumIndex)) {
        return "democracy/referenda";
      }
      break;
    case "communityMotion":
      return "community-council/motions";
    case "communityTreasuryProposal":
      return "community-treasury/proposals";
    case "multiAssetBounty":
      return "treasury/multi-asset-bounties";
    case "multiAssetChildBounty":
      return "treasury/multi-asset-child-bounties";
  }

  throw new Error(`Unknown post type: ${postType}`);
}
