import { getTimelineStatus } from "next-common/utils/pages";
import { useOnchainData, usePostResource } from "next-common/context/post";
import formatTime from "next-common/utils/viewfuncs/formatDate";
import React, { useMemo } from "react";
import SymbolBalance from "next-common/components/values/symbolBalance";
import sortTimeline from "next-common/utils/timeline/sort";

function makePublicProposalTimelineData(timeline, detailType) {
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
      return {
        time: formatTime(item.indexer.blockTime),
        indexer: item.indexer,
        status: getTimelineStatus(detailType, item.method ?? item.name),
        data: getTimelineData(item.args ?? {}, item.method ?? item.name),
      };
    });
  return sortTimeline(timelineData);
}

export default function usePublicProposalTimeline() {
  const { timeline } = useOnchainData();
  const { detailType } = usePostResource();
  return useMemo(
    () => makePublicProposalTimelineData(timeline, detailType),
    [timeline, detailType],
  );
}
