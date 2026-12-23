import React from "react";
import {
  DemocracyProposalNavigator,
  NavigationWrapper,
  DemocracyReferendumNavigator,
} from "./navigators";
import { usePost } from "next-common/context/post";
import { PublicProposalTreasurySpendNavigator } from "./democracyNavigator";
import { getPublicProposalIndex } from "next-common/utils/democracy/proposal/id";

export default function DemocracyProposalNavigation() {
  const post = usePost();
  const publicProposal = post?.onchainData;
  const proposalIndex = getPublicProposalIndex(post);
  const referendumIndex =
    post?.referendumIndex ?? publicProposal?.referendumIndex;

  return (
    <NavigationWrapper>
      <DemocracyProposalNavigator
        proposalIndex={proposalIndex}
        isLink={false}
      />
      <DemocracyReferendumNavigator referendumIndex={referendumIndex} />
      <PublicProposalTreasurySpendNavigator publicProposal={publicProposal} />
    </NavigationWrapper>
  );
}
