import { useCallback, useReducer } from "react";
import BigNumber from "bignumber.js";
import useAsyncQuery from "next-common/hooks/useAsyncQuery";
import { getAddressVotingBalance } from "next-common/utils/democracy/getAddressVotingBalance";

export function useAddressVotingBalance(api, address) {
  const [attempt, refresh] = useReducer((n) => n + 1, 0);
  const read = useCallback(async () => {
    const balance = await getAddressVotingBalance(api, address);
    if (balance == null || !new BigNumber(balance).isFinite()) {
      throw new Error("Missing voting balance");
    }
    return balance;
    // A refresh must invalidate the preceding request for the same signer.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [api, address, attempt]);
  const query = useAsyncQuery(api && address ? read : null);
  return {
    balance: query?.value ?? null,
    isLoading: !!address && !query,
    failed: !!query?.failed,
    refresh,
  };
}
