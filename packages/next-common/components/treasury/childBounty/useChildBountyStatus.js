import useBestBountyStorage from "next-common/hooks/treasury/bounty/useBestBountyStorage";

export function useChildBountyStatus(parentBountyId, childBountyId) {
  const child = useBestBountyStorage(
    "ChildBounties",
    "ChildBounties",
    parentBountyId,
    childBountyId,
  );
  return child?.status ?? null;
}
