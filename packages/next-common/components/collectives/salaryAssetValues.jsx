import BigNumber from "bignumber.js";
import ValueDisplay from "next-common/components/valueDisplay";
import { useSalaryAsset } from "next-common/hooks/fellowship/salary/useSalaryAsset";

export function normalizeSalaryAssetValue(value = {}) {
  if (typeof value === "string" || typeof value === "number") {
    return { usdt: value.toString(), hollar: "0" };
  }

  return {
    usdt: value.usdt || "0",
    hollar: value.hollar || "0",
  };
}

export function isPositiveAmount(value) {
  return new BigNumber(value || 0).gt(0);
}

export default function SalaryAssetValues({
  salary,
  align = "right",
  className = "",
}) {
  const { symbol } = useSalaryAsset();
  const value = normalizeSalaryAssetValue(salary);
  const hasUsdt = isPositiveAmount(value.usdt);
  const hasHollar = isPositiveAmount(value.hollar);

  if (!hasUsdt && !hasHollar && !salary?.unresolved?.length) {
    return <ValueDisplay value="0" symbol={symbol} />;
  }

  return (
    <div
      className={`flex flex-col gap-1 ${
        align === "right" ? "items-end" : "items-start"
      } ${className}`}
    >
      {salary?.unresolved?.map(({ amount, paidIndexer }, index) => (
        <ValueDisplay
          key={index}
          value={amount}
          symbol={`raw (#${paidIndexer?.blockHeight})`}
        />
      ))}
      {hasUsdt && (
        <ValueDisplay value={value.usdt} symbol="USDT" showVerySmallNumber />
      )}
      {hasHollar && (
        <ValueDisplay
          value={value.hollar}
          symbol="HOLLAR"
          showVerySmallNumber
        />
      )}
    </div>
  );
}
