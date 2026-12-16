import { useMemo, useSyncExternalStore } from "react";
import { useContextApi } from "next-common/context/api";
import { useChain } from "next-common/context/chain";
import useSubStorage from "../common/useSubStorage";
import {
  createSubscriptionStore,
  emptyStore,
  waitingStore,
} from "../common/subscriptionStore";

function useAccountDerive(api, address, section, method) {
  const chain = useChain();
  const store = useMemo(() => {
    const derive = api?.derive?.[section]?.[method];
    if (!derive || !address) return emptyStore;
    const key = `${chain}:derive:${section}:${method}:${address}`;
    return createSubscriptionStore(api, key, (publish) =>
      derive(address, publish),
    );
  }, [chain, api, address, section, method]);
  return useSyncExternalStore(
    store.subscribe,
    store.getSnapshot,
    waitingStore.getSnapshot,
  ).result;
}

export function useSubAccount(address) {
  const api = useContextApi();
  const { result: account, loading } = useSubStorage(
    "system",
    "account",
    [address],
    {
      skip: !address,
    },
  );
  const activeAddress = account && address;
  const balanceAll = useAccountDerive(api, activeAddress, "balances", "all");
  const stakingInfo = useAccountDerive(
    api,
    activeAddress,
    "staking",
    "account",
  );
  const data = useMemo(
    () => (account ? { account, balanceAll, stakingInfo } : null),
    [account, balanceAll, stakingInfo],
  );
  return { data, isLoading: loading };
}
