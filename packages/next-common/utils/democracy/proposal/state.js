export const publicProposalFinalStates = [
  "Tabled",
  "Canceled",
  "Cleared",
  "Removed",
  "FastTracked",
];
const terminalMethods = new Set([
  ...publicProposalFinalStates,
  "ProposalCanceled",
  "clearPublicProposals",
  "FastTrack",
]);

export function isDemocracyProposalFinished(post, config) {
  const data = post?.onchainData;
  const state = data?.state?.state ?? data?.state?.name ?? data?.state;
  return (
    data?.isFinal === true ||
    data?.referendumIndex != null ||
    post?.referendumIndex != null ||
    config.finalStates.includes(state)
  );
}

// DepositOf is cleared when the proposal leaves PublicProps. A later
// cancellation can follow Tabled, so use the first terminal event.
export function getSecondSnapshot(proposal, blockTime) {
  const terminal = (proposal.timeline ?? []).reduce((earliest, item) => {
    if (
      !terminalMethods.has(item?.method ?? item?.name) ||
      item.indexer?.blockHeight == null
    )
      return earliest;
    return !earliest || item.indexer.blockHeight < earliest.blockHeight
      ? item.indexer
      : earliest;
  }, null);
  const state = proposal.state?.state ?? proposal.state?.name;
  const indexer =
    terminal ?? (terminalMethods.has(state) ? proposal.state.indexer : null);
  if (!(indexer?.blockHeight > 0)) return null;
  return {
    blockHeight: indexer.blockHeight - 1,
    blockTime:
      indexer.blockTime == null
        ? undefined
        : indexer.blockTime - (blockTime ?? 0),
  };
}
