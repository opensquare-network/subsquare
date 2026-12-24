import { getPostStatusColumn } from "next-common/components/postList/columns/status";
import { TipTag } from "next-common/components/tags/state/treasury";
import { useChain, useChainSettings } from "next-common/context/chain";
import createDetailLoader from "../createDetailLoader";
import { detailColumn } from "../detailColumn";
import { EmptyList } from "next-common/utils/constants";
import { getReasonPostTitleColumn } from "../columns";
import normalizeTipListItem from "next-common/utils/viewfuncs/treasury/normalizeTipListItem";
import ValueDisplay from "next-common/components/valueDisplay";
import { toPrecision } from "next-common/utils";
import { isNil } from "lodash-es";
import { useMemo } from "react";

function createTipLoader(deposit) {
  return createDetailLoader(
    deposit,
    `treasury/tips/${deposit.hash}`,
    deposit.hash,
    (result) => ({
      state: {
        state: result.onchainData?.state?.state,
        tipsCount: result.onchainData?.meta?.tips?.length || 0,
      },
    }),
  );
}

export function useDepositTreasuryTipsTab(deposits = []) {
  const chain = useChain();
  const { decimals, symbol } = useChainSettings();
  const activeCount = deposits?.length || 0;
  const formatter = (item) => normalizeTipListItem(chain, item);
  const loaders = useMemo(() => deposits?.map(createTipLoader), [deposits]);

  return {
    loading: isNil(deposits),
    source: deposits,
    name: "Tips",
    activeCount,
    formatter,
    columns: [
      detailColumn(getReasonPostTitleColumn(), formatter),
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
      detailColumn(getPostStatusColumn(TipTag), formatter, true),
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
