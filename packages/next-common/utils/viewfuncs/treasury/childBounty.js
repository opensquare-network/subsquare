import {
  isNumericId,
  isNumericSegmentsId,
  isObjectId,
} from "next-common/utils/routeParams";

// Only composite routes identify both keys needed for a storage lookup.
export function parseChildBountyId(id) {
  if (typeof id !== "string" || !isNumericSegmentsId(id)) return null;
  const parts = id.split("_");
  if (parts.length !== 2 && parts.length !== 3) return null;
  const [parentBountyId, index, blockHeight] = parts.map(Number);
  return { parentBountyId, index, blockHeight };
}

export function isChildBountyId(id) {
  return isNumericId(id) || isObjectId(id) || !!parseChildBountyId(id);
}

export function getChildBountyDisplayIndex(item) {
  return `${item.parentBountyId}_${item.index}`;
}

// Poll the exact creation block even if the same pair is reused later.
export function getChildBountyDetailId(item) {
  const height = item.indexer?.blockHeight ?? item.indexerBlockHeight;
  if (item.parentBountyId == null || item.index == null) {
    return item._id ?? null;
  }
  const pair = getChildBountyDisplayIndex(item);
  return height == null ? item._id ?? pair : `${pair}_${height}`;
}

export function getChildBountyIndex(item) {
  return item.onchainData?.hasSameParentAndIndex || item.hasSameParentAndIndex
    ? getChildBountyDetailId(item)
    : getChildBountyDisplayIndex(item);
}
