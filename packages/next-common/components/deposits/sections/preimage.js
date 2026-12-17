import { useDepositSourcesContext } from "../context/depositSourcesContext";
import { DEPOSIT_QUERY_STATUS } from "next-common/hooks/deposits/useDepositQuery";

export default function usePreimageDepositsData() {
  const { preimage } = useDepositSourcesContext();
  const ready = preimage.status === DEPOSIT_QUERY_STATUS.SUCCESS;

  return {
    deposits: ready ? preimage.data?.items ?? [] : null,
    total: ready ? preimage.data?.total ?? 0 : 0,
    loading:
      preimage.status === DEPOSIT_QUERY_STATUS.IDLE ||
      preimage.status === DEPOSIT_QUERY_STATUS.LOADING,
    error: preimage.status === DEPOSIT_QUERY_STATUS.ERROR,
    onRetry: preimage.retry,
  };
}
