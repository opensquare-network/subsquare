import { DemocracyExternalTag } from "next-common/components/tags/state/democracy";
import { useOnchainData } from "next-common/context/post";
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

function makeExternalTimelineData(timeline) {
  const rows = (timeline || [])
    .filter((item) => item?.indexer)
    .map((item) => {
      const method = item.method ?? item.name;
      return {
        time: formatTime(item.indexer.blockTime),
        indexer: item.indexer,
        status: { Tag: DemocracyExternalTag, value: method },
        data: makeSingleExternalTimelineData(item.args, method),
      };
    });
  return sortTimeline(rows);
}

export default function useExternalProposalTimeline() {
  const { timeline } = useOnchainData();
  return useMemo(() => makeExternalTimelineData(timeline), [timeline]);
}
