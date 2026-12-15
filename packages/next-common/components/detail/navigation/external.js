import React from "react";
import {
  CouncilMotionNavigator,
  DemocracyExternalNavigator,
  NavigationWrapper,
  DemocracyReferendumNavigator,
  TechCommMotionNavigator,
} from "./navigators";
import { usePost } from "next-common/context/post";
import { ExternalTreasurySpendNavigator } from "./democracyNavigator";
import { getExternalProposalHash } from "next-common/utils/democracy/proposal/id";

export default function ExternalNavigation() {
  const post = usePost();

  const external = post?.onchainData;

  return (
    <NavigationWrapper>
      {external?.motions?.map((motion, key) => (
        <CouncilMotionNavigator key={key} motion={motion} hasTriangle={false} />
      ))}
      <DemocracyExternalNavigator
        hash={getExternalProposalHash(post)}
        isLink={false}
      />
      {external?.techCommMotions?.map((techCommMotion, key) => (
        <TechCommMotionNavigator motion={techCommMotion} key={key} />
      ))}

      {/* altair use council to `fast_track` external proposal, so here we have councilMotions*/}
      {external?.councilMotions?.map((motion, key) => (
        <CouncilMotionNavigator key={key} motion={motion} />
      ))}

      <DemocracyReferendumNavigator
        referendumIndex={post?.referendumIndex ?? external?.referendumIndex}
      />
      <ExternalTreasurySpendNavigator external={external} />
    </NavigationWrapper>
  );
}
