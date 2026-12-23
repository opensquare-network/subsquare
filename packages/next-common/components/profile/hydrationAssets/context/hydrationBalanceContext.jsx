"use client";

import { createContext, useContext, useMemo } from "react";
import BigNumber from "bignumber.js";
import useHydrationTotalAssetsBalance from "next-common/hooks/ecoAssets/hydration";
import useProfileAddress from "next-common/components/profile/useProfileAddress";
import { HydrationSDKProvider } from "next-common/hooks/ecoAssets/hydration/context/hydrationSDKContext";
import HydrationStatus from "../hydrationStatus";

const HydrationBalanceContext = createContext(null);

function HydrationTotalBalanceProviderImpl({ children }) {
  const address = useProfileAddress();
  const { balance, subtotal, unpriced, isLoading, error, retry } =
    useHydrationTotalAssetsBalance(address);
  const hasBalance = useMemo(() => {
    if (isLoading || !balance) {
      return false;
    }

    return new BigNumber(balance).isGreaterThan(0);
  }, [balance, isLoading]);

  return (
    <HydrationBalanceContext.Provider
      value={{
        balance,
        subtotal,
        unpriced,
        isLoading,
        hasBalance,
        error,
        retry,
      }}
    >
      {children}
    </HydrationBalanceContext.Provider>
  );
}

export function HydrationBalanceProvider({ children }) {
  return (
    <HydrationSDKProvider fallback={HydrationStatus}>
      <HydrationTotalBalanceProviderImpl>
        {children}
      </HydrationTotalBalanceProviderImpl>
    </HydrationSDKProvider>
  );
}

export function useHydrationBalanceContext() {
  const context = useContext(HydrationBalanceContext);
  return context;
}
