import React from "react";
import { isNil } from "lodash-es";
import {
  CouncilMotionNavigator,
  DemocracyExternalNavigator,
  DemocracyProposalNavigator,
  NavigationWrapper,
  DemocracyReferendumNavigator,
  TechCommMotionNavigator,
} from "./navigators";
import { usePost } from "next-common/context/post";
import { DemocracyReferendaTreasurySpendNavigator } from "./democracyNavigator";

export default function ReferendumNavigation() {
  const post = usePost();
  const referendum = post.onchainData;
  const proposalIndex = post.proposalIndex ?? referendum.publicProposalIndex;
  const externalProposalHash =
    post.externalProposalHash ?? referendum.externalProposalHash;
  const externalIndexer =
    post.externalProposalIndexer ?? referendum.externalProposalIndexer;
  const referendumIndex = post.referendumIndex ?? referendum.referendumIndex;

  if (!isNil(proposalIndex)) {
    return (
      <NavigationWrapper>
        <DemocracyProposalNavigator proposalIndex={proposalIndex} />
        <DemocracyReferendumNavigator
          referendumIndex={referendumIndex}
          isLink={false}
        />
        <DemocracyReferendaTreasurySpendNavigator
          treasurySpendIndexes={referendum?.treasurySpendIndexes}
        />
      </NavigationWrapper>
    );
  }

  if (isNil(externalProposalHash)) {
    return null;
  }

  return (
    <NavigationWrapper>
      {referendum?.motions?.map((motion, key) => (
        <CouncilMotionNavigator key={key} motion={motion} hasTriangle={false} />
      ))}
      <DemocracyExternalNavigator
        blockHeight={externalIndexer?.blockHeight}
        hash={externalProposalHash}
      />
      {referendum?.techCommMotions?.map((techCommMotion, key) => (
        <TechCommMotionNavigator motion={techCommMotion} key={key} />
      ))}
      {/* used for altair, they use council to fast_track external proposal */}
      {referendum?.councilMotions?.map((motion, key) => (
        <CouncilMotionNavigator key={key} motion={motion} hasTriangle={false} />
      ))}
      <DemocracyReferendumNavigator
        referendumIndex={referendumIndex}
        isLink={false}
      />
      <DemocracyReferendaTreasurySpendNavigator
        treasurySpendIndexes={referendum?.treasurySpendIndexes}
      />
    </NavigationWrapper>
  );
}

export function KintsugiReferendumNavigation() {
  const post = usePost();
  const onchainData = post?.onchainData;
  const proposalIndex = onchainData?.publicProposalIndex ?? post?.proposalIndex;

  if (isNil(proposalIndex)) {
    return null;
  }

  return (
    <NavigationWrapper>
      <DemocracyProposalNavigator proposalIndex={proposalIndex} />
      {onchainData?.techCommMotions?.map((techCommMotion, key) => (
        <TechCommMotionNavigator motion={techCommMotion} key={key} />
      ))}
      <DemocracyReferendumNavigator
        referendumIndex={onchainData?.referendumIndex ?? post?.referendumIndex}
        isLink={false}
      />
    </NavigationWrapper>
  );
}
