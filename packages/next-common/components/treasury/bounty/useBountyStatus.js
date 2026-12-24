import useBestBountyStorage from "next-common/hooks/treasury/bounty/useBestBountyStorage";

export function useBountyStatus(bountyIndex) {
  const bounty = useBestBountyStorage("Bounties", "Bounties", bountyIndex);
  return bounty?.status ?? null;
}
