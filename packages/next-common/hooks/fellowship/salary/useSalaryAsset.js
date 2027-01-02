import { usePageProps } from "next-common/context/page";
import { useMemo, useSyncExternalStore } from "react";
import { useChain } from "next-common/context/chain";
import { useCollectivesSection } from "next-common/context/collectives/collectives";
import {
  createSubscriptionStore,
  emptyStore,
  waitingStore,
} from "next-common/hooks/common/subscriptionStore";
import { backendApi } from "next-common/services/nextApi";
import { isCollectivesChain } from "next-common/utils/chain";
import { getSalaryAsset } from "next-common/utils/consts/getSalaryAsset";

const fixedSalary = [
  { blockHeight: 0, eventIndex: -1, symbol: "USDT", decimals: 6 },
];

function subscribeHistory(section, publish) {
  let stopped = false;
  let timer;
  let previous;
  async function refresh() {
    try {
      const { result } = await backendApi.fetch(`${section}/salary/config`);
      if (Array.isArray(result) && result.length && !stopped) {
        const key = JSON.stringify(result);
        if (key !== previous) {
          previous = key;
          publish(result);
        }
      }
    } catch {
      // Keep the last successful history during transient backend failures.
    } finally {
      if (!stopped) timer = setTimeout(refresh, previous ? 60000 : 10000);
    }
  }

  refresh();
  return () => {
    stopped = true;
    clearTimeout(timer);
  };
}

// All rows in a table share one request and one refresh timer per section.
export function useSalaryHistory() {
  const section = useCollectivesSection();
  const chain = useChain();
  const initial = usePageProps()?.[section + "SalaryHistory"];
  const dynamic =
    isCollectivesChain(chain) && ["fellowship", "secretary"].includes(section);
  const store = useMemo(
    () =>
      dynamic
        ? createSubscriptionStore(
            backendApi,
            `${chain}:salary:${section}`,
            (publish) => subscribeHistory(section, publish),
          )
        : emptyStore,
    [chain, section, dynamic],
  );

  const { result } = useSyncExternalStore(
    store.subscribe,
    store.getSnapshot,
    waitingStore.getSnapshot,
  );
  return dynamic ? result ?? initial : fixedSalary;
}

export function useSalaryAsset(indexer) {
  return getSalaryAsset(useSalaryHistory(), indexer);
}
