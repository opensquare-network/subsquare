import { getDemocracyVoteInfo } from "./democracy/referendum";

export default function getReferendumTime(
  data,
  status,
  oneBlockTime,
  blockHeight,
  latestBlockTime,
) {
  const {
    voteFinished,
    voteFinishedIndexer,
    voteFinishedHeight,
    awaitingExecution,
  } = getDemocracyVoteInfo(data);
  const { delay, end } = status;
  if (voteFinished) {
    const execution = data.timeline?.find(
      (item) => (item?.method ?? item?.name) === "Executed",
    );
    const endTime = voteFinishedIndexer?.blockTime;
    const delayTime = execution?.indexer?.blockTime;
    // Anchor the estimate to the recorded vote end. Today's chain height may
    // be on a different chain after a migration.
    if (
      awaitingExecution &&
      endTime != null &&
      voteFinishedHeight != null &&
      oneBlockTime &&
      data.willExecuteAt >= voteFinishedHeight
    ) {
      return {
        endTime,
        delayTime:
          Number(endTime) +
          (data.willExecuteAt - voteFinishedHeight) * oneBlockTime,
        isDelayEstimated: true,
      };
    }
    return { endTime, delayTime };
  }
  if (!oneBlockTime || !latestBlockTime || blockHeight == null || end == null) {
    return {};
  }
  const endTime = Number(latestBlockTime) + (end - blockHeight) * oneBlockTime;
  return {
    endTime,
    isEndEstimated: true,
    delayTime: delay == null ? undefined : endTime + delay * oneBlockTime,
    isDelayEstimated: delay != null,
  };
}
