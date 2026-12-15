import { getTimelineStatus } from "next-common/utils/pages";
import { useOnchainData, usePostResource } from "next-common/context/post";
import sortTimeline from "next-common/utils/timeline/sort";
import formatTime from "next-common/utils/viewfuncs/formatDate";
import { useMemo } from "react";

function makeSingleExternalTimelineData(args, method) {
  if (method !== "fastTrack" || !Array.isArray(args)) return args;
  const find = (...names) =>
    args.find((arg) => names.includes(arg?.name))?.value;
  const proposalHash = find("proposal_hash", "proposalHash");
  const votingPeriod = find("voting_period", "votingPeriod");
  const delay = find("delay");
  return {
    ...(proposalHash != null && { proposalHash }),
    ...(votingPeriod != null && { votingPeriod: `${votingPeriod} blocks` }),
    ...(delay != null && { delay: `${delay} blocks` }),
  };
}

function makeExternalTimelineData(timeline, detailType) {
  const rows = (timeline || [])
    .filter((item) => item?.indexer)
    .map((item) => {
      return {
        time: formatTime(item.indexer.blockTime),
        indexer: item.indexer,
        status: getTimelineStatus(detailType, item.method ?? item.name),
        data: makeSingleExternalTimelineData(
          item.args,
          item.method ?? item.name,
        ),
      };
    });
  return sortTimeline(rows);
}

export default function useExternalProposalTimeline() {
  const { timeline } = useOnchainData();
  const { detailType } = usePostResource();
  return useMemo(
    () => makeExternalTimelineData(timeline, detailType),
    [timeline, detailType],
  );
}
