import CountDown from "../countDown";

export default function TreasurySummarySpendPeriodCountDown({
  summary,
  size,
  width,
}) {
  const { elapsedBlocks, periodBlocks } = summary;
  if (!periodBlocks) return null;

  const percent = Math.floor((elapsedBlocks * 100) / periodBlocks);
  return (
    <div className="flex max-sm:hidden">
      <CountDown percent={percent} size={size} width={width} />
    </div>
  );
}
