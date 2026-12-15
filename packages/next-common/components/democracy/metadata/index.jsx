import React from "react";
import { useSelector } from "react-redux";
import KVList from "../../listInfo/kvList";
import useLatestBlockTime from "../../../utils/hooks/useBlockTime";
import getReferendumTime from "../../../utils/referendumTime";
import BlockValue from "./blockValue";
import Threshold from "./threshold";
import { blockTimeSelector } from "../../../store/reducers/chainSlice";
import Copyable from "next-common/components/copyable";
import AddressUser from "next-common/components/user/addressUser";
import useChainOrScanHeight from "next-common/hooks/height";
import useDemocracyReferendum from "next-common/context/democracy/referenda/status";

export default function ReferendumMetadata({
  proposer,
  status,
  onchainData,
  hash,
}) {
  const oneBlockTime = useSelector(blockTimeSelector);
  const blockHeight = useChainOrScanHeight();
  const { voteFinished, voteFinishedHeight } = useDemocracyReferendum();
  const latestBlockTime = useLatestBlockTime(!voteFinished);
  const { delay, end, threshold } = status;
  const { endTime, delayTime, isEndEstimated, isDelayEstimated } =
    getReferendumTime(
      onchainData,
      status,
      oneBlockTime,
      blockHeight,
      latestBlockTime,
    );
  const metadata = [
    ["Proposer", proposer ? <AddressUser add={proposer} key="user" /> : "--"],
    ["Hash", hash ? <Copyable key="hash">{hash}</Copyable> : "--"],
    [
      "Delay",
      <BlockValue
        key="delay"
        height={delay ?? "--"}
        time={delayTime}
        isEstimated={isDelayEstimated}
      />,
    ],
    [
      "End",
      <BlockValue
        key="end"
        height={end ?? voteFinishedHeight ?? "--"}
        time={endTime}
        isEstimated={isEndEstimated}
      />,
    ],
    [
      "Threshold",
      threshold ? <Threshold threshold={threshold} key="threshold" /> : "--",
    ],
  ];
  return <KVList title="Metadata" data={metadata} showFold />;
}
