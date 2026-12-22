import ValueDisplay from "./valueDisplay";

export default function TreasuryRequestingValue({ valuation, priceLoading }) {
  if (valuation.status === "unavailable") {
    return <span>{priceLoading ? "Loading..." : "Unavailable"}</span>;
  }

  return (
    <span className="whitespace-nowrap">
      <ValueDisplay
        className="font-bold"
        value={valuation.knownValue}
        symbol=""
        prefix="$"
      />
      {valuation.status === "partial" && " (partial)"}
    </span>
  );
}
