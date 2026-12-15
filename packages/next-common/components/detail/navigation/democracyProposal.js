import React from "react";
import {
  DemocracyProposalNavigator,
  NavigationWrapper,
  DemocracyReferendumNavigator,
  TechCommMotionNavigator,
} from "./navigators";
import { isNil } from "lodash-es";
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

export function KintsugiDemocracyProposalNavigation() {
  const post = usePost();
  const onchainData = post?.onchainData;
  const referendumIndex = onchainData?.referendumIndex ?? post?.referendumIndex;

  return (
    <NavigationWrapper>
      <div>{`Proposal #${getPublicProposalIndex(post)}`}</div>
      {onchainData?.techCommMotions?.map((techCommMotion, key) => (
        <TechCommMotionNavigator motion={techCommMotion} key={key} />
      ))}
      {!isNil(referendumIndex) && (
        <DemocracyReferendumNavigator referendumIndex={referendumIndex} />
      )}
    </NavigationWrapper>
  );
}
