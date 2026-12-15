import React from "react";
import {
  getDemocracyVoteInfo,
  getIndexedReferendumStatus,
} from "../../../utils/democracy/referendum";
import { useEstimateBlocksTime } from "../../../utils/hooks";
import CountDown from "../../_CountDown";
import { bigNumber2Locale } from "../../../utils";
import useChainOrScanHeight from "next-common/hooks/height";

export default function ReferendumElapse({ detail }) {
  const blockHeight = useChainOrScanHeight();
  const onchain = detail?.onchainData ?? {};
  const { voteFinished } = getDemocracyVoteInfo(onchain);
  const startHeight = onchain.indexer?.blockHeight;
  const meta = getIndexedReferendumStatus(onchain);
  const estimatedBlocksTime = useEstimateBlocksTime(meta.end - blockHeight);

  if (
    voteFinished ||
    !blockHeight ||
    !estimatedBlocksTime ||
    meta.end == null ||
    startHeight == null
  ) {
    return null;
  }

  if (meta.end <= startHeight || blockHeight >= meta.end) {
    return null;
  }

  return (
    <CountDown
      numerator={blockHeight - startHeight}
      denominator={meta.end - startHeight}
      tooltipContent={`End in ${estimatedBlocksTime}, #${bigNumber2Locale(
        meta.end.toString(),
      )}`}
    />
  );
}
