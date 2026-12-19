import Tooltip from "next-common/components/tooltip";
import CountDown from "next-common/components/_CountDown";
import { toPercentage } from "next-common/utils";

export default function SpendPeriodCountdown({ summary }) {
  const { elapsedBlocks, periodBlocks } = summary;
  if (!periodBlocks) return null;
  const percentage = toPercentage(elapsedBlocks / periodBlocks, 2);
  return (
    <Tooltip
      content={`${percentage}%`}
      className={"z-10 inline-flex items-center !ml-2"}
    >
      <CountDown
        numerator={percentage}
        denominator={100}
        backgroundColor="var(--theme100)"
        foregroundColor="var(--theme500)"
      />
    </Tooltip>
  );
}
