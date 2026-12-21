import { useCallback } from "react";
import { useAssetHubPapi } from "next-common/hooks/chain/useAssetHubApi";
import useAsyncQuery from "next-common/hooks/useAsyncQuery";
import { getTokenAccount, normalizeTokenBalance } from "./tokenBalanceAccount";

export default function useTokenBalance({ address, token }) {
  const papi = useAssetHubPapi();
  const canLoad = !!papi && !!address && !!token;
  const load = useCallback(
    (signal) => {
      if (!canLoad) {
        return null;
      }
      return getTokenAccount(papi, token, address, signal);
    },
    [address, canLoad, papi, token],
  );
  const normalize = useCallback(
    (account) => normalizeTokenBalance(account, token),
    [token],
  );
  const result = useAsyncQuery(canLoad ? load : null, normalize);

  return {
    balance: result?.failed ? null : result?.value ?? null,
    error: !!result?.failed,
    loading: canLoad && !result,
  };
}
