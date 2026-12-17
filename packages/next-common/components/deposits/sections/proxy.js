import { useDepositSourcesContext } from "../context/depositSourcesContext";
import { DEPOSIT_QUERY_STATUS } from "next-common/hooks/deposits/useDepositQuery";

export function useProxyDepositsData() {
  const { proxy } = useDepositSourcesContext();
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
