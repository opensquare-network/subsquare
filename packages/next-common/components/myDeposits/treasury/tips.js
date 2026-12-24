import { getPostStatusColumn } from "next-common/components/postList/columns/status";
import { TipTag } from "next-common/components/tags/state/treasury";
import { useChain, useChainSettings } from "next-common/context/chain";
import { backendApi } from "next-common/services/nextApi";
import { EmptyList } from "next-common/utils/constants";
import { getReasonPostTitleColumn } from "../columns";
import normalizeTipListItem from "next-common/utils/viewfuncs/treasury/normalizeTipListItem";
import ValueDisplay from "next-common/components/valueDisplay";
import { toPrecision } from "next-common/utils";
import { isNil } from "lodash-es";
import { useMemo, useSyncExternalStore } from "react";

// The reason and status cells share one request without reloading the table.
function createTipLoader(deposit) {
  const listeners = new Set();
  let item;
  let request;

  const unavailable = {
    title: deposit.hash,
    ...deposit,
    detailUnavailable: true,
    retryDetail: {
      load,
      subscribe(notify) {
        listeners.add(notify);
        return () => listeners.delete(notify);
      },
      getSnapshot: () => item,
    },
  };

  function publish(next) {
    item = next;
    listeners.forEach((notify) => notify());
  }

  async function fetchTip() {
    const { result } = await backendApi.fetch(`treasury/tips/${deposit.hash}`);
    if (!result) return unavailable;
    return {
      ...result,
      ...deposit,
      state: {
        state: result.onchainData?.state?.state,
        tipsCount: result.onchainData?.meta?.tips?.length || 0,
      },
    };
  }

  // Share pending requests and keep successes for this deposit snapshot only.
  function load() {
    if (!request) {
      request = fetchTip()
        .catch(() => unavailable)
        .then((next) => {
          if (next.detailUnavailable) request = null;
          publish(next);
          return next;
        });
      publish(null);
    }
    return request;
  }

  return load;
}

function TipDetailCell({ row, column, showRetry }) {
  const chain = useChain();
  const { subscribe, getSnapshot, load } = row.retryDetail;
  const item = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  if (item && !item.detailUnavailable) {
    return column.cellRender(normalizeTipListItem(chain, item));
  }
  if (!showRetry) return column.cellRender(row);
  return (
    <div className="text12Medium text-textTertiary">
      {row.status}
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

function detailColumn(column, showRetry = false) {
  return {
    ...column,
    cellRender(row) {
      if (!row.retryDetail) return column.cellRender(row);
      return <TipDetailCell row={row} column={column} showRetry={showRetry} />;
    },
  };
}

export function useDepositTreasuryTipsTab(deposits = []) {
  const chain = useChain();
  const { decimals, symbol } = useChainSettings();
  const activeCount = deposits?.length || 0;
  const loaders = useMemo(() => deposits?.map(createTipLoader), [deposits]);

  return {
    loading: isNil(deposits),
    source: deposits,
    name: "Tips",
    activeCount,
    formatter(item) {
      const row = normalizeTipListItem(chain, item);
      return item.detailUnavailable
        ? { ...row, status: "Details unavailable" }
        : row;
    },
    columns: [
      detailColumn(getReasonPostTitleColumn()),
      {
        name: "Bond Balance",
        className: "w-40 text-right",
        cellRender(data) {
          return (
            <ValueDisplay
              className="text14Medium text-textPrimary"
              value={toPrecision(data.deposit, decimals)}
              symbol={symbol}
            />
          );
        },
      },
      detailColumn(getPostStatusColumn(TipTag), true),
    ],
    api: {
      async fetchData() {
        if (deposits?.length) {
          const items = await Promise.all(loaders.map((load) => load()));

          return {
            result: {
              items,
              total: activeCount,
            },
          };
        }

        return { result: EmptyList };
      },
    },
  };
}
