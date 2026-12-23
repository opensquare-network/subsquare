import React, { useMemo } from "react";
import { usePostResource } from "next-common/context/post";
import formatTime from "next-common/utils/viewfuncs/formatDate";
import { TreasuryTag } from "next-common/components/tags/state/treasury";
import { createMotionTimelineData } from "next-common/utils/pages/timeline/motion";
import { createReferendumTimelineData } from "next-common/utils/pages/timeline/referendum";
import sortTimeline from "next-common/utils/timeline/sort";
import SymbolBalance from "next-common/components/values/symbolBalance";
import AddressUser from "next-common/components/user/addressUser";

function getTimelineData(args, method) {
  switch (method) {
    case "Proposed":
      return {
        Index: `#${args.index}`,
      };
    case "Awarded":
      return {
        Beneficiary: <AddressUser add={args.beneficiary} />,
        Award: <SymbolBalance value={args.award} />,
      };
  }
  return args;
}

function getGov2ReferendumTimeline(timelineItem, treasuryProposal) {
  const indexer = timelineItem.extrinsicIndexer ?? timelineItem.indexer;

  return [
    {
      indexer,
      time: formatTime(indexer?.blockTime),
      status: {
        value: `Referenda #${treasuryProposal.gov2Referendum}`,
        link: `/referenda/${treasuryProposal.gov2Referendum}`,
      },
    },
    {
      indexer,
      time: formatTime(indexer?.blockTime),
      status: { Tag: TreasuryTag, value: "Approved" },
    },
  ];
}

export default function useTreasuryTimelineData(treasuryProposal) {
  const { capabilities } = usePostResource();
  const { motionBasePath } = capabilities.treasuryProposal;

  return useMemo(() => {
    const data = (treasuryProposal?.timeline || []).flatMap((item) => {
      const indexer = item.extrinsicIndexer ?? item.indexer;

      const method = item.method ?? item.name;

      // Handle Gov2 created treasury proposal
      if (method === "SpendApproved" && treasuryProposal.isByGov2) {
        return getGov2ReferendumTimeline(item, treasuryProposal);
      }

      return {
        indexer,
        time: formatTime(indexer?.blockTime),
        status: {
          Tag: TreasuryTag,
          value: method === "SpendApproved" ? "Approved" : method,
        },
        data: getTimelineData(item.args, method),
      };
    });

    const motions =
      treasuryProposal?.motions
        ?.filter((motion) => motion?.timeline?.length)
        .map((motion) => {
          return createMotionTimelineData(motion, true, motionBasePath);
        }) ?? [];

    const referendums =
      treasuryProposal?.referendums
        ?.filter((referendum) => referendum?.timeline?.length)
        .map((referendum) => {
          return createReferendumTimelineData(
            referendum,
            true,
            "/democracy/referenda",
          );
        }) ?? [];

    return sortTimeline([...data, ...motions, ...referendums]);
  }, [treasuryProposal, motionBasePath]);
}
