import { isNil } from "lodash-es";
import treasuryPallets from "next-common/utils/treasury/pallets";

export function getOpenGovReferendaIndexer(post) {
  return {
    pallet: "referenda",
    object: "referendumInfoFor",
    proposed_height: post.indexer.blockHeight,
    id: post.referendumIndex,
  };
}

export function getFellowshipReferendaIndexer(post) {
  return {
    pallet: "fellowshipReferenda",
    object: "referendumInfoFor",
    proposed_height: post.indexer.blockHeight,
    id: post.referendumIndex,
  };
}

export function getTreasuryProposalIndexer(post) {
  return {
    pallet: treasuryPallets.standard,
    object: "proposals",
    proposed_height: post.indexer.blockHeight,
    id: post.proposalIndex,
  };
}

export function getCommunityTreasuryProposalIndexer(post) {
  return {
    pallet: treasuryPallets.community,
    object: "proposals",
    proposed_height: post.indexer.blockHeight,
    id: post.proposalIndex,
  };
}

export function getTreasurySpendIndexer(post) {
  return {
    pallet: treasuryPallets.standard,
    object: "spends",
    proposed_height: post.indexer.blockHeight,
    id: post.index,
  };
}

export function getFellowshipTreasurySpendIndexer(post) {
  return {
    pallet: treasuryPallets.fellowship,
    object: "spends",
    proposed_height: post.indexer.blockHeight,
    id: post.index,
  };
}

export function getMotionProposalIndexer(post) {
  return {
    pallet: "council",
    object: "proposalOf",
    proposed_height: post.indexer.blockHeight,
    id: post.hash,
  };
}

export function getDemocracyExternalIndexer(post) {
  return {
    pallet: "democracy",
    object: "nextExternal",
    proposed_height: post.indexer.blockHeight,
    id: post.externalProposalHash,
  };
}

export function getDemocracyPublicIndexer(post) {
  return {
    pallet: "democracy",
    object: "publicProps",
    proposed_height: post.indexer.blockHeight,
    id: post.proposalIndex,
  };
}

export function getDemocracyReferendumIndexer(post) {
  return {
    pallet: "democracy",
    object: "referendumInfoOf",
    proposed_height: post.indexer.blockHeight,
    id: post.referendumIndex,
  };
}

export function getTechCommMotionIndexer(post) {
  return {
    pallet: "technicalCommittee",
    object: "proposalOf",
    proposed_height: post.indexer.blockHeight,
    id: post.hash,
  };
}

export function getCommunityMotionProposalIndexer(post) {
  return {
    pallet: "communityCouncil",
    object: "proposalOf",
    proposed_height: post.indexer.blockHeight,
    id: post.hash,
  };
}

export function getMultiAssetBountyIndexer(post) {
  return {
    pallet: "multiAssetBounties",
    object: "bounties",
    proposed_height: post.indexer.blockHeight,
    id: post.bountyIndex,
  };
}

export function getMultiAssetChildBountyIndexer(post) {
  return {
    pallet: "multiAssetBounties",
    object: "childBounties",
    proposed_height: post.indexer.blockHeight,
    id: `${post.parentBountyId}_${post.index}_${post.indexer.blockHeight}`,
  };
}

export default function getProposalIndexer(post) {
  const refToPost = post.refToPost;
  const type = refToPost?.postType;
  if (type === "referendaReferendum") {
    return getOpenGovReferendaIndexer(refToPost);
  } else if (type === "fellowshipReferendum") {
    return getFellowshipReferendaIndexer(refToPost);
  } else if (type === "treasuryProposal") {
    return getTreasuryProposalIndexer(refToPost);
  } else if (type === "treasurySpend") {
    return getTreasurySpendIndexer(refToPost);
  } else if (type === "fellowshipTreasurySpend") {
    return getFellowshipTreasurySpendIndexer(refToPost);
  } else if (type === "motion") {
    return getMotionProposalIndexer(refToPost);
  } else if (type === "techCommMotion") {
    return getTechCommMotionIndexer(refToPost);
  } else if (type === "democracy") {
    if (refToPost?.externalProposalHash) {
      return getDemocracyExternalIndexer(refToPost);
    } else if (!isNil(refToPost?.proposalIndex)) {
      return getDemocracyPublicIndexer(refToPost);
    } else if (!isNil(refToPost?.referendumIndex)) {
      return getDemocracyReferendumIndexer(refToPost);
    }
  } else if (type === "communityMotion") {
    return getCommunityMotionProposalIndexer(refToPost);
  } else if (type === "communityTreasuryProposal") {
    return getCommunityTreasuryProposalIndexer(refToPost);
  } else if (type === "multiAssetBounty") {
    return getMultiAssetBountyIndexer(refToPost);
  } else if (type === "multiAssetChildBounty") {
    return getMultiAssetChildBountyIndexer(refToPost);
  }
  throw new Error(`Invalid post type for getProposalIndexer: ${type}`);
}
