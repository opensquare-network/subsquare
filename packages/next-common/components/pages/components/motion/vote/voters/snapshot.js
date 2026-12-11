import isMotionEnded from "next-common/utils/motion/isMotionEnded";

function hasBlockReference(indexer) {
  return indexer?.blockHash != null || indexer?.blockHeight != null;
}

export function getMotionMembersSnapshot(onchainData) {
  if (!isMotionEnded(onchainData)) {
    return { indexer: null, historical: false, snapshot: "current" };
  }

  const endIndexer = onchainData?.state?.indexer;
  if (hasBlockReference(endIndexer)) {
    return { indexer: endIndexer, historical: true, snapshot: "end" };
  }

  return {
    indexer: onchainData?.indexer ?? null,
    historical: true,
    snapshot: "start",
  };
}
