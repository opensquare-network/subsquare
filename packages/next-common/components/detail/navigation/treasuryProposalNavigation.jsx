import { useOnchainData, usePostResource } from "../../../context/post";
import Link from "next-common/components/link";
import { isNil } from "lodash-es";
import { NavigationWrapper } from "./navigators";
import React from "react";
import TriangleRight from "../../../assets/imgs/icons/arrow-triangle-right.svg";
import ReferendaReferendumLink from "next-common/components/detail/navigation/common/referendaReferendumLink";

export default function TreasuryProposalNavigation() {
  const onchainData = useOnchainData();
  const { gov2Referendum, proposalIndex, communityMotions } = onchainData;
  const { navigation, motionBasePath } =
    usePostResource().capabilities.treasuryProposal;

  if (navigation === "communityMotion") {
    const index =
      communityMotions?.[0]?.index ?? onchainData.motions?.[0]?.index;
    if (isNil(index)) return null;
    return (
      <NavigationWrapper>
        Treasury Proposal #{proposalIndex}
        <div>
          <TriangleRight />
        </div>
        <Link href={`${motionBasePath}/${index}`}>{`Motion #${index}`}</Link>
      </NavigationWrapper>
    );
  }

  if (isNil(gov2Referendum)) {
    return null;
  }

  return (
    <NavigationWrapper>
      <ReferendaReferendumLink referendumIndex={gov2Referendum} />
      <div>
        <TriangleRight />
      </div>
      Treasury #{proposalIndex}
    </NavigationWrapper>
  );
}
