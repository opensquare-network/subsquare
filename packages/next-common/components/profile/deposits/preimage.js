import { useProfileDeposits } from "./context/profileDepositsContext";
import { DEPOSIT_QUERY_STATUS } from "./context/useProfileDepositQuery";

export default function useProfilePreimageDepositsData() {
  const { preimage } = useProfileDeposits();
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
