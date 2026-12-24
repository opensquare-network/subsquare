import { useSyncExternalStore } from "react";

function DetailCell({ row, column, formatter, showRetry }) {
  const { subscribe, getSnapshot, load } = row.retryDetail;
  const item = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  if (item && !item.detailUnavailable) {
    return column.cellRender?.(formatter(item));
  }
  if (!showRetry) return column.cellRender?.(row);
  return (
    <div className="text12Medium text-textTertiary">
      Details unavailable
      <button
        type="button"
        className="block ml-auto text-theme500 hover:underline"
        disabled={!item}
        onClick={load}
      >
        {item ? "Retry" : "Retrying…"}
      </button>
    </div>
  );
}

export function detailColumn(column, formatter, showRetry = false) {
  return {
    ...column,
    cellRender(row) {
      if (!row.retryDetail) return column.cellRender?.(row);
      return (
        <DetailCell
          formatter={formatter}
          row={row}
          column={column}
          showRetry={showRetry}
        />
      );
    },
  };
}
