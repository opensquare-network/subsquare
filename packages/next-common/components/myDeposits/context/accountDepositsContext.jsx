import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { usePathname } from "next/navigation";
import { useChain, useChainSettings } from "next-common/context/chain";
import { useContextApi } from "next-common/context/api";
import { useContextPapi } from "next-common/context/papi";
import useRealAddress from "next-common/utils/hooks/useRealAddress";
import {
  DepositSourcesProvider,
  useDepositSourcesContext,
} from "next-common/components/deposits/context/depositSourcesContext";

const AccountDepositsContext = createContext(null);
const emptySession = { scope: null, consumers: 0, key: 0 };

export default function AccountDepositsProvider({ children }) {
  const address = useRealAddress();
  const pathname = usePathname();
  const onDeposits = pathname?.startsWith("/account/deposits");
  const chain = useChain();
  const api = useContextApi();
  const { enablePapi } = useChainSettings();
  const { api: papi } = useContextPapi();
  const preimageApi = enablePapi ? papi : api;
  const scope = useMemo(
    () => ({ chain, api, preimageApi, address }),
    [chain, api, preimageApi, address],
  );

  // Hide an obsolete snapshot immediately, but only reset the shared source
  // hooks on the deposits route. Reconnecting must not remount other pages.
  const [session, setSession] = useState(emptySession);
  const current = session.scope === scope;
  if (onDeposits && session.scope && !current) {
    setSession({ ...emptySession, key: session.key + 1 });
  }

  const subscribe = useCallback(() => {
    setSession((prev) => ({ ...prev, scope, consumers: prev.consumers + 1 }));
    return () =>
      setSession((prev) =>
        prev.scope === scope
          ? { ...prev, consumers: prev.consumers - 1 }
          : prev,
      );
  }, [scope]);
  const enabled = !!(onDeposits && address && (api || preimageApi));
  const active = enabled && current && session.consumers > 0;

  // The shared identity subscription stays started after its first load.
  // Remove its address while idle to release it without losing settled reads.
  return (
    <DepositSourcesProvider
      key={session.key}
      address={active ? address : null}
      active={active}
    >
      <AccountSnapshot
        address={address}
        current={current}
        active={active}
        subscribe={enabled ? subscribe : null}
      >
        {children}
      </AccountSnapshot>
    </DepositSourcesProvider>
  );
}

function AccountSnapshot({ address, current, active, subscribe, children }) {
  const sources = useDepositSourcesContext();
  // Consumers register after mount, so the first render always has idle sources.
  // Keep the complete result for other tabs when identity is unsubscribed.
  const [idle] = useState(sources);
  const [snapshot, setSnapshot] = useState(null);
  useEffect(() => {
    if (!current) setSnapshot(null);
    else if (active) setSnapshot(sources.count === null ? null : sources);
  }, [active, current, sources]);

  const deposits = active
    ? sources
    : (current && snapshot) || { ...idle, address };
  return (
    <AccountDepositsContext.Provider value={{ deposits, subscribe }}>
      {children}
    </AccountDepositsContext.Provider>
  );
}

export function useMyDeposits() {
  const context = useContext(AccountDepositsContext);
  const subscribe = context?.subscribe;
  useEffect(() => subscribe?.(), [subscribe]);
  if (!context) {
    throw new Error(
      "useMyDeposits must be used within AccountDepositsProvider",
    );
  }
  return context.deposits;
}

export function useMyDepositsCount() {
  return useMyDeposits().count;
}
