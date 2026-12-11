const terminalMethods = new Set(["TipClosed", "TipRetracted", "TipSlashed"]);

function hasBlockReference(indexer) {
  return indexer?.blockHash != null || indexer?.blockHeight != null;
}

function getTerminalIndexer(tip) {
  if (hasBlockReference(tip?.state?.indexer)) {
    return tip.state.indexer;
  }

  return [...(tip?.timeline || [])]
    .reverse()
    .find((item) => terminalMethods.has(item?.method))?.indexer;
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
