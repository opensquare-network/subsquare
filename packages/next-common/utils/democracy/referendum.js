const cancellations = new Set(["Cancelled", "Canceled", "Removed"]);
const voteEndEvents = new Set([
  "Passed",
  "NotPassed",
  "Finished",
  ...cancellations,
]);
const executionEvents = new Set([
  "Executed",
  "PreimageMissing",
  "PreimageInvalid",
]);

function method(item) {
  return item?.method ?? item?.name;
}

export function getDemocracyVoteInfo(referendum = {}) {
  const { state, info, isFinal, isVoteFinished, willExecuteAt } =
    referendum ?? {};
  const name = state?.state ?? state?.name ?? state;
  const timeline = referendum?.timeline ?? [];
  const end = timeline.find((item) => voteEndEvents.has(method(item)));
  const outcome = method(end) ?? name;
  const executed =
    executionEvents.has(name) ||
    timeline.some((item) => executionEvents.has(method(item)));
  const voteFinished =
    isVoteFinished === true ||
    isFinal === true ||
    !!info?.finished ||
    voteEndEvents.has(outcome) ||
    executed;
  const voteFinishedIndexer =
    end?.indexer ?? (voteEndEvents.has(name) ? state?.indexer : null);
  let approved =
    info?.finished?.approved ?? end?.args?.approved ?? state?.args?.approved;
  if (cancellations.has(name) || cancellations.has(outcome)) {
    approved = undefined;
  } else if (outcome === "Passed") {
    approved = true;
  } else if (outcome === "NotPassed") {
    approved = false;
  } else if (executed && approved == null) {
    approved = true;
  }
  return {
    voteFinished,
    voteFinishedIndexer,
    voteFinishedHeight: voteFinishedIndexer?.blockHeight ?? info?.finished?.end,
    approved,
    awaitingExecution:
      approved === true &&
      name === "Passed" &&
      !executed &&
      !isFinal &&
      willExecuteAt != null,
  };
}

export function getIndexedReferendumStatus(data) {
  const status = data.status ?? data.info?.ongoing ?? data.meta ?? {};
  return {
    ...status,
    tally: data.tally ?? data.info?.ongoing?.tally ?? status.tally,
  };
}
