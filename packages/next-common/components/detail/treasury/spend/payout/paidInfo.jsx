import React from "react";
import { useOnchainData, usePostState } from "next-common/context/post";
import useTreasurySpendRequest from "next-common/hooks/treasury/spend/useTreasurySpendRequest";
import { ClaimInfoText } from "next-common/components/treasury/common/styled";
import ExternalLink from "next-common/components/externalLink";

export default function PayHint() {
  const state = usePostState();
  const { extracted } = useOnchainData();
  const { beneficiaryLink } = useTreasurySpendRequest(extracted);
  const link = beneficiaryLink && (
    <ExternalLink className="text12Medium" href={beneficiaryLink}>
      Check the beneficiary
    </ExternalLink>
  );

  if (["Paid", "Processed"].includes(state)) {
    return <ClaimInfoText>This spend has been paid. {link}</ClaimInfoText>;
  }

  return link;
}
