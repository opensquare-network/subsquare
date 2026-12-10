import { getUniqueMotionId } from "next-common/utils/motion";
import { NavigationWrapper } from "next-common/components/detail/navigation/navigators";
import { useChain } from "next-common/context/chain";
import {
  ExternalCouncilMotionNavigator,
  ExternalProposalNavigator,
  ExternalReferendumNavigator,
  ExternalTechCommMotionNavigator,
  ExternalTreasurySpendNavigator,
  MultiMotionNavigator,
} from "next-common/components/detail/navigation/democracyNavigator";
import { CouncilMotionNavigator } from "next-common/components/detail/navigation/navigators";

export default function DemocracyNavigate({ motion }) {
  const chain = useChain();
  if (
    motion?.externalProposals?.length !== 1 &&
    motion?.operateExternals?.length !== 1
  ) {
    return null;
  }

  const motionId = getUniqueMotionId(motion, chain);
  const external =
    motion.externalProposals?.[0] || motion.operateExternals?.[0];

  return (
    <NavigationWrapper>
      <MultiMotionNavigator
        motions={external?.motions}
        Navigator={CouncilMotionNavigator}
        pageMotionId={motionId}
      />
      <ExternalProposalNavigator external={external} />
      <ExternalTechCommMotionNavigator
        external={external}
        pageMotionId={motionId}
      />
      <ExternalCouncilMotionNavigator
        external={external}
        pageMotionId={motionId}
      />
      <ExternalReferendumNavigator external={external} />
      <ExternalTreasurySpendNavigator external={external} />
    </NavigationWrapper>
  );
}
