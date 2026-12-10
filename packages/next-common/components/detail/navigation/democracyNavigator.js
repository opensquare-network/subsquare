import React from "react";
import TriangleRight from "next-common/assets/imgs/icons/arrow-triangle-right.svg";
import { getUniqueMotionId } from "next-common/utils/motion";
import {
  CouncilMotionNavigator,
  DemocracyExternalNavigator,
  DemocracyReferendumNavigator,
  TechCommMotionNavigator,
  TreasurySpendNavigator,
} from "./navigators";

export function MotionNavigator({
  motion,
  pageMotionId,
  Navigator,
  hasTriangle = true,
}) {
  const isPageMotion = getUniqueMotionId(motion) === pageMotionId;
  return (
    <Navigator
      motion={motion}
      isLink={!isPageMotion}
      hasTriangle={hasTriangle}
    />
  );
}

export function MultiMotionNavigator({ motions = [], Navigator, pageMotionId }) {
  return motions.map((item, index) => (
    <div key={getUniqueMotionId(item)}>
      <MotionNavigator
        motion={item}
        Navigator={Navigator}
        pageMotionId={pageMotionId}
        hasTriangle={index > 0}
      />
    </div>
  ));
}

export function ExternalProposalNavigator({ external }) {
  return (
    <DemocracyExternalNavigator
      blockHeight={external.indexer.blockHeight}
      hash={external.proposalHash}
    />
  );
}

export function ExternalTechCommMotionNavigator({ external, pageMotionId }) {
  if (external.techCommMotions?.length > 0) {
    return (
      <>
        <TriangleRight />
        <MultiMotionNavigator
          motions={external.techCommMotions}
          Navigator={TechCommMotionNavigator}
          pageMotionId={pageMotionId}
        />
      </>
    );
  }
}

export function ExternalCouncilMotionNavigator({ external, pageMotionId }) {
  if (external.councilMotions?.length > 0) {
    return (
      <>
        <TriangleRight />
        <MultiMotionNavigator
          motions={external.councilMotions}
          Navigator={CouncilMotionNavigator}
          pageMotionId={pageMotionId}
        />
      </>
    );
  }
}

export function ExternalReferendumNavigator({ external }) {
  const referendumIndex = external.referendumIndex;
  if (referendumIndex === undefined) {
    return null;
  }
  return <DemocracyReferendumNavigator referendumIndex={referendumIndex} />;
}

export function ExternalTreasurySpendNavigator({ external }) {
  if (!external.referendum) {
    return null;
  }
  return (
    <DemocracyReferendaTreasurySpendNavigator
      treasurySpendIndexes={external.referendum.treasurySpendIndexes}
    />
  );
}

export function PublicProposalTreasurySpendNavigator({ publicProposal }) {
  if (!publicProposal.referendum) {
    return null;
  }
  return (
    <DemocracyReferendaTreasurySpendNavigator
      treasurySpendIndexes={publicProposal.referendum.treasurySpendIndexes}
    />
  );
}

export function DemocracyReferendaTreasurySpendNavigator({
  treasurySpendIndexes = [],
}) {
  return treasurySpendIndexes.map((proposalIndex, i) => (
    <div key={proposalIndex}>
      <TriangleRight />
      <TreasurySpendNavigator
        key={proposalIndex}
        index={proposalIndex}
        hasTriangle={i > 0}
      />
    </div>
  ));
}
