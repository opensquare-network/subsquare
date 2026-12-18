import Tooltip from "next-common/components/tooltip";
import TimeAge from "next-common/components/time/timeAge";
import { calculateBlockTimestamp } from "next-common/hooks/common/useBlockTimestamp";
import { useChainSettings } from "next-common/context/chain";
import { blockTimeSelector } from "next-common/store/reducers/chainSlice";
import { useSelector } from "react-redux";
import { formatTimeDuration } from "next-common/utils/viewfuncs/formatTimeDuration";
import CallColumnContent from "./callColumnContent";
import { useMemo } from "react";
import { useExecutionTimeContext } from "./context";

export function ExecutionTimeButton() {
  const { isTime, toggleIsTime } = useExecutionTimeContext();
  return (
    <button className="text-theme500" onClick={toggleIsTime}>
      {isTime ? "Time" : "Age"}
    </button>
  );
}

export function useExecutionTimeColumn(currentHeight, blockTime) {
  return useMemo(
    () => ({
      name: <ExecutionTimeButton />,
      width: 220,
      className: "min-w-[200px]",
      render: ({ blockNumber }) => (
        <ExecutionTimeColumnContent
          height={blockNumber}
          currentHeight={currentHeight}
          blockTime={blockTime}
        />
      ),
    }),
    [currentHeight, blockTime],
  );
}

export function PeriodicColumn(blockTime) {
  return {
    key: "interval",
    name: "Interval",
    width: 180,
    render: ({ maybe_periodic: periodic }) => (
      <PeriodicColumnContent blockTime={blockTime} periodic={periodic} />
    ),
  };
}

export function OriginColumn() {
  return {
    name: "Origin",
    key: "origin",
    width: 140,
    render: ({ originRole }) => originRole,
  };
}

export function CallColumn() {
  return {
    key: "call",
    name: "Call",
    className: "text-right",
    render: ({ call }) => <CallColumnContent call={call} />,
  };
}

const staticColumns = [OriginColumn(), CallColumn()];

export function useColumnsDef(currentHeight) {
  const { assethubMigration } = useChainSettings();
  const localBlockTime = useSelector(blockTimeSelector);
  const blockTime = assethubMigration?.relayBlockTime ?? localBlockTime;
  const executionTimeColumn = useExecutionTimeColumn(currentHeight, blockTime);

  return useMemo(
    () => [executionTimeColumn, PeriodicColumn(blockTime), ...staticColumns],
    [executionTimeColumn, blockTime],
  );
}

function ExecutionTimeColumnContent({ height, currentHeight, blockTime }) {
  const { isTime } = useExecutionTimeContext();
  const timestamp = useMemo(() => {
    if (!currentHeight || !blockTime) return null;
    return calculateBlockTimestamp(height, blockTime, currentHeight);
  }, [height, blockTime, currentHeight]);

  if (!timestamp) {
    return "-";
  }

  return (
    <Tooltip content={`#${height?.toLocaleString()}`}>
      <TimeAge isTime={isTime} time={timestamp} />
    </Tooltip>
  );
}

function PeriodicColumnContent({ periodic, blockTime }) {
  const [period, count] = periodic ?? [];

  if (!period || !blockTime) {
    return "-";
  }

  return (
    <Tooltip content={`Period: ${period} blocks, Remaining times: ${count}`}>
      {formatTimeDuration(blockTime * period)}
    </Tooltip>
  );
}
