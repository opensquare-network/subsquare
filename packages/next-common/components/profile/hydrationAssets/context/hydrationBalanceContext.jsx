"use client";

import { createContext, useContext, useMemo } from "react";
import BigNumber from "bignumber.js";
import useHydrationTotalAssetsBalance from "next-common/hooks/ecoAssets/hydration";
import useProfileAddress from "next-common/components/profile/useProfileAddress";
import { HydrationSDKProvider } from "next-common/hooks/ecoAssets/hydration/context/hydrationSDKContext";
import HydrationStatus from "../hydrationStatus";

const HydrationBalanceContext = createContext(null);

function HydrationBalanceContextProvider({ children, balance, isLoading }) {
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
        isLoading,
        hasBalance,
      }}
    >
      {children}
    </HydrationBalanceContext.Provider>
  );
}

function HydrationTotalBalanceProviderImpl({ children }) {
  const address = useProfileAddress();
  const { balance, isLoading } = useHydrationTotalAssetsBalance(address);

  return (
    <HydrationBalanceContextProvider balance={balance} isLoading={isLoading}>
      {children}
    </HydrationBalanceContextProvider>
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
