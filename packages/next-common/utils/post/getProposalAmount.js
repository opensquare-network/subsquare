export default function getProposalAmount({ onchainData, value }) {
  const amount = onchainData?.isTreasury
    ? onchainData.treasuryInfo?.amount
    : value;
  if (amount != null) return { amount };

  // Lists display one source, even when a batch includes both kinds of calls.
  const { allSpends, allFundBounties } = onchainData ?? {};
  if (allSpends?.length) return { spends: allSpends };
  if (allFundBounties?.length) return { spends: allFundBounties };
  return {};
}
