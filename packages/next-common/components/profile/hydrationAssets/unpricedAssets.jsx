export default function UnpricedAssets({ assets, error, includePositions }) {
  if (!assets?.length) return null;
  return (
    <div
      className="mt-2 text14Medium text-textTertiary break-words"
      role="status"
    >
      Unpriced assets ({assets.join(", ")})
      {!error && (
        <>
          {" "}
          have no route to USDT. The subtotal excludes these assets
          {includePositions && " and any positions that depend on them"}.
        </>
      )}
    </div>
  );
}
