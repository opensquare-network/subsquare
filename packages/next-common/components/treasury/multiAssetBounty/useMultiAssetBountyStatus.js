import useBestBountyStorage from "next-common/hooks/treasury/bounty/useBestBountyStorage";

export default function useMultiAssetBountyStatus(bountyIndex) {
  const bounty = useBestBountyStorage(
    "MultiAssetBounties",
    "Bounties",
    bountyIndex,
  );
  return bounty?.status;
}
