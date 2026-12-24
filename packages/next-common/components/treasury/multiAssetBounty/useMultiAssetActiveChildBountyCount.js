import useBestBountyStorage from "next-common/hooks/treasury/bounty/useBestBountyStorage";

// Children remain in storage until payout is confirmed. Only an explicit
// zero allows awarding or closing the parent.
export default function useMultiAssetActiveChildBountyCount(bountyIndex) {
  return useBestBountyStorage(
    "MultiAssetBounties",
    "ChildBountiesPerParent",
    bountyIndex,
  );
}
