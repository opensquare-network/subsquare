import { useSelector } from "react-redux";
import FieldLoading from "next-common/components/icons/fieldLoading";
import { blockTimeSelector } from "next-common/store/reducers/chainSlice";
import { formatTimeDuration } from "next-common/utils/viewfuncs/formatTimeDuration";

export default function SpendPeriod({ summary, inline = false }) {
  const blockTime = Number(useSelector(blockTimeSelector));
  const { remainingBlocks, periodBlocks } = summary;
  if (!periodBlocks || !Number.isFinite(blockTime) || blockTime <= 0) {
    return <FieldLoading />;
  }

  const options = { withUnitSpace: !inline };
  const remainingTime = formatTimeDuration(
    remainingBlocks * blockTime,
    options,
  );
  const totalTime = formatTimeDuration(periodBlocks * blockTime, options);

  if (inline) {
    return (
      <>
        <span className="text12Medium text-textPrimary">{remainingTime}</span>
        <span className="text12Medium text-textTertiary">/ {totalTime}</span>
      </>
    );
  }

  return (
    <>
      {remainingTime.split(" ").map((part, index) => (
        <span className={index % 2 === 1 ? "unit" : ""} key={index}>
          {part}
        </span>
      ))}
      <div className="!ml-0 text12Medium text-textTertiary">/ {totalTime}</div>
    </>
  );
}
