import { useOnchainData } from "../../../context/post";
import CountDown from "../../_CountDown";
import React from "react";
import { useEstimateBlocksTime } from "../../../utils/hooks";
import { bigNumber2Locale } from "../../../utils";
import { CountDownWrapper } from "next-common/components/detail/common/styled";
import useChainOrScanHeight from "next-common/hooks/height";
import useDemocracyReferendum from "next-common/context/democracy/referenda/status";

export default function ReferendumVoteEndCountDown() {
  const onchain = useOnchainData();
  const {
    status: { end },
    voteFinished,
  } = useDemocracyReferendum();
  const blockHeight = useChainOrScanHeight();
  const startHeight = onchain.indexer?.blockHeight;
  const estimatedBlocksTime = useEstimateBlocksTime(end - blockHeight);

  if (
    voteFinished ||
    end == null ||
    startHeight == null ||
    end <= startHeight ||
    !blockHeight ||
    !estimatedBlocksTime
  ) {
    return null;
  }

  if (blockHeight >= end) {
    return null;
  }

  const tooltipContent = `End in ${estimatedBlocksTime}, #${bigNumber2Locale(
    end.toString(),
  )}`;
  return (
    <CountDownWrapper>
      <CountDown
        numerator={blockHeight - startHeight}
        denominator={end - startHeight}
        tooltipContent={tooltipContent}
      />
      <span>{tooltipContent}</span>
    </CountDownWrapper>
  );
}
