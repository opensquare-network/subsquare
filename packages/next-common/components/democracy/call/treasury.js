import React from "react";
import Link from "next-common/components/link";
import treasuryPallets from "next-common/utils/treasury/pallets";

export default function extractTreasuryFields(call = {}) {
  const { section, method, args = [] } = call || {};
  if (
    section !== treasuryPallets.standard ||
    !["approveProposal", "rejectProposal"].includes(method)
  ) {
    return [];
  }

  const proposalId = args[0].value;
  return [
    [
      "Link to",
      <Link
        key="proposal-link"
        href={`/treasury/proposals/${proposalId}`}
      >{`Treasury Proposal #${proposalId}`}</Link>,
    ],
  ];
}
