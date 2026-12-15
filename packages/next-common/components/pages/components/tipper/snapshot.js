import { isTerminalTipState } from "next-common/utils/treasury/tip/state";

function hasBlockReference(indexer) {
  return indexer?.blockHash != null || indexer?.blockHeight != null;
}

function getTerminalIndexer(tip) {
  if (
    isTerminalTipState(tip?.state) &&
    hasBlockReference(tip?.state?.indexer)
  ) {
    return tip.state.indexer;
  }

  return [...(tip?.timeline || [])]
    .reverse()
    .find(
      (item) =>
        isTerminalTipState(item?.method ?? item?.name) &&
        hasBlockReference(item?.indexer),
    )?.indexer;
}

export function getTipperMembersSnapshot(tip, finished) {
  if (!finished) {
    return { indexer: null, historical: false, snapshot: "current" };
  }

  const endIndexer = getTerminalIndexer(tip);
  if (hasBlockReference(endIndexer)) {
    return { indexer: endIndexer, historical: true, snapshot: "end" };
  }

  return {
    indexer: tip?.indexer ?? null,
    historical: true,
    snapshot: "start",
  };
}
