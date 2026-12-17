import DepositTemplate from "next-common/components/myDeposits/depositTemplate";
import { MenuProxy } from "@osn/icons/subsquare";
import { MapDataList } from "next-common/components/dataList";
import { useEffect, useState } from "react";
import {
  delegateeColumn,
  typeColumn,
  useDelayBlockOrTimeColumn,
} from "next-common/components/profile/proxy/common/columns";
import ValueDisplay from "next-common/components/valueDisplay";
import { useChainSettings } from "next-common/context/chain";
import { toPrecision } from "next-common/utils";
import { useProfileDeposits } from "./context/profileDepositsContext";
import { DEPOSIT_QUERY_STATUS } from "./context/useProfileDepositQuery";

export function useProfileProxyDepositsData() {
  const { proxy } = useProfileDeposits();
  const ready = proxy.status === DEPOSIT_QUERY_STATUS.SUCCESS;
  const data = ready ? proxy.data : null;

  return {
    items: data?.items ?? [],
    total: data?.total ?? 0,
    balance: data?.balance ?? 0,
    loading:
      proxy.status === DEPOSIT_QUERY_STATUS.IDLE ||
      proxy.status === DEPOSIT_QUERY_STATUS.LOADING,
    error: proxy.status === DEPOSIT_QUERY_STATUS.ERROR,
    onRetry: proxy.retry,
  };
}

export function TotalBalance({ balance }) {
  const { decimals, symbol } = useChainSettings();

  if (balance === 0) {
    return null;
  }

  return (
    <div className="inline-flex items-center h-8 mr-3">
      <ValueDisplay
        className="text14Medium text-textPrimary"
        value={toPrecision(balance, decimals)}
        symbol={symbol}
      />
    </div>
  );
}

export default function ProxyDeposits({ deposits }) {
  const { items, total, loading, balance, error, onRetry } = deposits;

  const [dataList, setDataList] = useState([]);
  const delayBlockOrTimeColumn = useDelayBlockOrTimeColumn();
  const columns = [delegateeColumn, typeColumn, delayBlockOrTimeColumn];

  useEffect(() => {
    if (loading) {
      return;
    }

    setDataList(items);
  }, [items, loading]);

  return (
    <DepositTemplate
      activeCount={total}
      loading={loading}
      error={error}
      onRetry={onRetry}
      name="Proxy"
      icon={<MenuProxy />}
      extra={<TotalBalance balance={balance} />}
    >
      <MapDataList
        loading={loading}
        noDataText="No proxy set"
        columnsDef={columns}
        data={dataList}
      />
    </DepositTemplate>
  );
}
