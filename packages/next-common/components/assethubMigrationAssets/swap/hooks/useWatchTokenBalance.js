import { useEffect, useMemo, useState } from "react";
import { useAssetHubPapi } from "next-common/hooks/chain/useAssetHubApi";
import {
  normalizeTokenBalance,
  watchTokenAccount,
} from "../../tokenBalanceAccount";

export default function useWatchTokenBalance({ address, token }) {
  const papi = useAssetHubPapi();
  const request = useMemo(
    () => (address && papi && token ? { address, papi, token } : null),
    [address, papi, token],
  );
  const [result, setResult] = useState(null);

  useEffect(() => {
    if (!request) {
      setResult(null);
      return;
    }
    const { address, papi, token } = request;
    let active = true;
    let subscription;
    const fail = (error) => {
      if (!active) return;
      console.error(`Failed to watch ${token.symbol} balance`, error);
      setResult({ request, balance: null, error: true });
    };
    const receive = ({ value }) => {
      if (!active) return;
      try {
        const balance = normalizeTokenBalance(value, token.type);
        setResult({ request, balance, error: false });
      } catch (error) {
        fail(error);
      }
    };

    try {
      subscription = watchTokenAccount(papi, token, address, "best").subscribe(
        receive,
        fail,
      );
    } catch (error) {
      fail(error);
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
    loading: !!request && !current,
  };
}
