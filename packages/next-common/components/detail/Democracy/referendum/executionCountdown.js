import { useOnchainData } from "next-common/context/post";
import { CountDownWrapper } from "next-common/components/detail/common/styled";
import { useEstimateBlocksTime } from "next-common/utils/hooks";
import { bigNumber2Locale } from "next-common/utils";
import BigNumber from "bignumber.js";
import CountDown from "next-common/components/_CountDown";
import React from "react";
import useDemocracyReferendum from "next-common/context/democracy/referenda/status";
import useChainOrScanHeight from "next-common/hooks/height";
import { useChainSettings } from "next-common/context/chain";

function ExecutionCountdown() {
  const onchain = useOnchainData();
  const { willExecuteAt } = onchain;
  const blockHeight = useChainOrScanHeight();
  const estimatedBlocksTime = useEstimateBlocksTime(
    willExecuteAt - blockHeight,
  );
  const { voteFinishedHeight } = useDemocracyReferendum();
  if (
    voteFinishedHeight == null ||
    !willExecuteAt ||
    willExecuteAt <= voteFinishedHeight ||
    !blockHeight ||
    blockHeight >= willExecuteAt
  ) {
    return;
  }

  const shortText = `Execution expected in ${estimatedBlocksTime}`;
  const longText = `${shortText}, #${bigNumber2Locale(
    new BigNumber(willExecuteAt).toString(),
  )}`;
  return (
    <CountDownWrapper>
      <CountDown
        numerator={blockHeight - voteFinishedHeight}
        denominator={willExecuteAt - voteFinishedHeight}
        tooltipContent={longText}
      />
      <span>{shortText}</span>
    </CountDownWrapper>
  );
}

export default function ExecutionCountdownGuard() {
  const { indexer } = useOnchainData();
  const { assethubMigration = {} } = useChainSettings();
  const migrationBlockTime = assethubMigration?.timestamp || 0;
  const { awaitingExecution } = useDemocracyReferendum();

  if (
    !awaitingExecution ||
    (migrationBlockTime && indexer?.blockTime < migrationBlockTime)
  ) {
    return;
  }

  return <ExecutionCountdown />;
}
