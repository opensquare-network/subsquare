import { useEffect, useMemo, useState } from "react";
import { useAssetHubPapi } from "next-common/hooks/chain/useAssetHubApi";
import {
  normalizeTokenBalance,
  watchTokenAccount,
} from "./tokenBalanceAccount";

export default function useWatchTokenBalance({ address, token }) {
  const papi = useAssetHubPapi();
  const request = useMemo(
    () => ({ address, papi, token }),
    [address, papi, token],
  );
  const [result, setResult] = useState(null);
  const canWatch = !!papi && !!address && !!token;

  useEffect(() => {
    const { address, papi, token } = request;

    if (!papi || !address || !token) {
      setResult({ request, balance: null, loading: false, error: null });
      return;
    }

    let active = true;
    let subscription;
    const update = (next) => {
      if (active) {
        setResult({ request, ...next });
      }
    };

    try {
      subscription = watchTokenAccount(papi, token, address).subscribe(
        ({ value: account }) => {
          try {
            update({
              balance: normalizeTokenBalance(account, token),
              loading: false,
              error: null,
            });
          } catch (error) {
            console.error(`Failed to watch ${token.symbol} balance`, error);
            update({ balance: null, loading: false, error });
          }
        },
        (error) => {
          console.error(`Failed to watch ${token.symbol} balance`, error);
          update({ balance: null, loading: false, error });
        },
      );
    } catch (error) {
      console.error(`Failed to watch ${token.symbol} balance`, error);
      update({ balance: null, loading: false, error });
    }

    return () => {
      active = false;
      subscription?.unsubscribe();
    };
  }, [request]);

  const current = result?.request === request ? result : null;
  return {
    balance: current?.balance ?? null,
    error: !!current?.error,
    loading: canWatch && !current ? true : current?.loading ?? false,
  };
}
