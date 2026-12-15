import styled from "styled-components";
import { getTimelineStatus } from "next-common/utils/pages";
import SymbolBalance from "next-common/components/values/symbolBalance";
import formatTime from "next-common/utils/viewfuncs/formatDate";
import React, { useMemo } from "react";
import AddressUser from "next-common/components/user/addressUser";
import { usePostResource } from "next-common/context/post";

const FlexEnd = styled.div`
  display: flex;
  justify-content: right;
`;

function foldClosedTipVotes(timeline) {
  const methods = timeline.map((item) => item.method);
  if (!methods.includes("TipClosed")) return timeline;

  // Include the opening call as the visible header of the folded votes.
  const firstTipIndex = Math.max(0, methods.indexOf("tip") - 1);
  const lastTipIndex = methods.lastIndexOf("tip");
  if (firstTipIndex >= lastTipIndex) {
    return timeline;
  }

  return [
    ...timeline.slice(0, firstTipIndex),
    timeline.slice(firstTipIndex, lastTipIndex + 1),
    ...timeline.slice(lastTipIndex + 1),
  ];
}

function getTimelineData(args, method) {
  switch (method) {
    case "tipNew":
    case "reportAwesome":
      return {
        Finder: (
          <FlexEnd>
            <AddressUser add={args.finder} />
          </FlexEnd>
        ),
        Beneficiary: (
          <FlexEnd>
            <AddressUser add={args.beneficiary?.id || args.beneficiary} />
          </FlexEnd>
        ),
        Reason: args.reason,
      };
    case "tip":
      return {
        Tipper: (
          <FlexEnd>
            <AddressUser add={args.tipper} />
          </FlexEnd>
        ),
        Value: <SymbolBalance value={args.award ?? args.value} />,
      };
    case "TipClosed":
      return {
        Beneficiary: (
          <FlexEnd>
            <AddressUser add={args.beneficiary} />
          </FlexEnd>
        ),
        Payout: <SymbolBalance value={args.payout} />,
      };
  }
  return args;
}

export default function useTipTimelineData(tip) {
  const { detailType } = usePostResource();
  return useMemo(() => {
    const data = (tip?.timeline || []).map((item) => {
      const method = item.method ?? item.name;
      return {
        time: formatTime(item.indexer?.blockTime),
        indexer: item.indexer,
        status: getTimelineStatus(detailType, method),
        data: getTimelineData(item.args ?? {}, method),
        method,
      };
    });

    return foldClosedTipVotes(data);
  }, [tip?.timeline, detailType]);
}
