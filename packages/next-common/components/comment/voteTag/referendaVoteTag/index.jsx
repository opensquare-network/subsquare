import React from "react";
import { useComment } from "../../context";
import Tooltip from "next-common/components/tooltip";
import SplitVoteTooltipContent from "./splitVoteTooltipContent";
import SplitAbstainVoteTooltipContent from "./splitAbstainTooltipContent";
import StandardVoteTooltipContent from "./standardVoteTooltipContent";
import { cn } from "next-common/utils";
import { useAddressVotesData } from "next-common/hooks/useAddressVotesData";

export function TagWrapper({ className, tooltipContent, children }) {
  return (
    <Tooltip content={tooltipContent}>
      <div
        className={cn(
          "py-[2px] px-[8px] rounded-[10px] text12Medium",
          className,
        )}
      >
        {children}
      </div>
    </Tooltip>
  );
}

function StandardAyeTag({ tooltipContent }) {
  return (
    <TagWrapper
      className="bg-green100 text-green500"
      tooltipContent={tooltipContent}
    >
      Aye
    </TagWrapper>
  );
}

function StandardNayTag({ tooltipContent }) {
  return (
    <TagWrapper
      className="bg-red100 text-red500"
      tooltipContent={tooltipContent}
    >
      Nay
    </TagWrapper>
  );
}

export function StandardVoteTagWithTooltipContent({ vote, tooltipContent }) {
  if (vote.aye) {
    return <StandardAyeTag tooltipContent={tooltipContent} />;
  } else {
    return <StandardNayTag tooltipContent={tooltipContent} />;
  }
}

export function StandardVoteTag({ vote, nestedVotes }) {
  const tooltipContent = (
    <StandardVoteTooltipContent vote={vote} nestedVotes={nestedVotes} />
  );
  return (
    <StandardVoteTagWithTooltipContent
      vote={vote}
      tooltipContent={tooltipContent}
    />
  );
}

export function SplitVoteTag({ votes }) {
  return (
    <TagWrapper
      className="bg-neutral300 text-textSecondary"
      tooltipContent={<SplitVoteTooltipContent votes={votes} />}
    >
      Split
    </TagWrapper>
  );
}

export function SplitAbstainVoteTag({ votes }) {
  return (
    <TagWrapper
      className="bg-neutral300 text-textSecondary"
      tooltipContent={<SplitAbstainVoteTooltipContent votes={votes} />}
    >
      SplitAbstain
    </TagWrapper>
  );
}

export default function ReferendaVoteTag({ allowSplitAbstain }) {
  const address = useComment()?.author?.address;
  const { getVote, getSplitVotes, nestedVotes } = useAddressVotesData();
  const votesData = getVote(address);

  if (!votesData) {
    return null;
  }

  if (votesData.isStandard || votesData.isDelegating) {
    return <StandardVoteTag vote={votesData} nestedVotes={nestedVotes} />;
  } else if (votesData.isSplit) {
    return <SplitVoteTag votes={getSplitVotes(address)} />;
  } else if (allowSplitAbstain && votesData.isSplitAbstain) {
    return <SplitAbstainVoteTag votes={getSplitVotes(address)} />;
  }

  return null;
}
