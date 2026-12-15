import React from "react";
import { useOnchainData, usePostResource } from "next-common/context/post";
import { NavigationWrapper } from "next-common/components/detail/navigation/navigators";
import ReferendaReferendumLink from "next-common/components/detail/navigation/common/referendaReferendumLink";
import { FellowshipReferendumLink } from "next-common/components/detail/referenda/whitelistNavigation";
import TriangleRight from "next-common/assets/imgs/icons/arrow-triangle-right.svg";
import {
  TreasurySpendByDemocracyExternalNavigation,
  TreasurySpendByDemocracyProposalNavigation,
} from "./treasurySpendByDemocracyNavigation";

export default function SpendNavigation() {
  const { navigation } = usePostResource().capabilities.treasurySpend;
  const { gov2Referendum, fellowshipReferendum, index } = useOnchainData();
  const fellowship = navigation === "fellowship";
  const referendumIndex = fellowship ? fellowshipReferendum : gov2Referendum;
  const ReferendumLink = fellowship
    ? FellowshipReferendumLink
    : ReferendaReferendumLink;

  return (
    <>
      {!fellowship && (
        <>
          <TreasurySpendByDemocracyProposalNavigation />
          <TreasurySpendByDemocracyExternalNavigation />
        </>
      )}
      {referendumIndex != null && (
        <NavigationWrapper>
          <ReferendumLink referendumIndex={referendumIndex} />
          <div>
            <TriangleRight />
          </div>
          Treasury Spend #{index}
        </NavigationWrapper>
      )}
    </>
  );
}
