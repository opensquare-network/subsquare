import { DemocracyProposalTag } from "next-common/components/tags/state/democracy";
import { useOnchainData } from "next-common/context/post";
import formatTime from "next-common/utils/viewfuncs/formatDate";
import React, { useMemo } from "react";
import SymbolBalance from "next-common/components/values/symbolBalance";
import sortTimeline from "next-common/utils/timeline/sort";

function makePublicProposalTimelineData(timeline) {
  const getTimelineData = (args, method) => {
    switch (method) {
      case "Proposed":
        return {
          Index: `#${args.index}`,
        };
      case "Tabled":
        return {
          "Referendum Index": `#${args.referendumIndex}`,
          Deposit: <SymbolBalance value={args.deposit} />,
          Depositors: (args.depositors || []).length,
        };
    }
    return args;
  };

  const timelineData = (timeline || [])
    .filter((item) => item?.indexer)
    .map((item) => {
      const method = item.method ?? item.name;
      return {
        time: formatTime(item.indexer.blockTime),
        indexer: item.indexer,
        status: {
          Tag: DemocracyProposalTag,
          value: method === "clearPublicProposals" ? "Cleared" : method,
        },
        data: getTimelineData(item.args ?? {}, method),
      };
    });
  return sortTimeline(timelineData);
}

export default function usePublicProposalTimeline() {
  const { timeline } = useOnchainData();
  return useMemo(() => makePublicProposalTimelineData(timeline), [timeline]);
}
