import { useMemo } from "react";
import BigNumber from "bignumber.js";
import {
  getAssetBySymbol,
  StatemintTreasuryAccount,
} from "next-common/hooks/treasury/useAssetHubTreasuryBalance";
import useQueryAssetHubAssets from "next-common/hooks/assetHub/useQueryAssetHubAssets";
import { useQueryAssetHubTreasuryFreeWithPapi } from "next-common/context/treasury/polkadotTreasury/hooks/useQueryAssetHubTreasuryFreeWithPapi";
import useTreasuryFreeWithPapi from "./useTreasuryFreeWithPapi";
import useTreasuryQuery from "./useTreasuryQuery";

function sumBalances(first, second) {
  if (first == null || second == null) return null;
  return new BigNumber(first).plus(second).toString();
}

async function readAssetBalance({ papi, assetId, address }) {
  const account = await papi.query.Assets.Account.getValue(assetId, address);
  return account?.balance?.toString() ?? "0";
}

function useStablecoinTotal(papi, address, symbol) {
  const { id: assetId } = getAssetBySymbol(symbol);
  const source = useMemo(
    () => (papi && address ? { papi, assetId, address } : null),
    [papi, assetId, address],
  );
  const relay = useTreasuryQuery(source, readAssetBalance);
  const hub = useQueryAssetHubAssets(assetId, StatemintTreasuryAccount);

  // A failed address lookup cannot start a balance read.
  if (address === null) return { total: null, isLoading: false };
  if (!relay || hub.isLoading) return { total: "0", isLoading: true };
  return {
    total: sumBalances(relay.value ?? null, hub.balance),
    isLoading: false,
  };
}

export default function usePolkadotTreasuryTotal(papi) {
  const relay = useTreasuryFreeWithPapi(papi);
  const hub = useQueryAssetHubTreasuryFreeWithPapi(StatemintTreasuryAccount);
  const address = relay.treasuryAccount ?? (relay.isLoading ? undefined : null);
  const usdt = useStablecoinTotal(papi, address, "USDT");
  const usdc = useStablecoinTotal(papi, address, "USDC");
  const isNativeLoading = relay.isLoading || hub.isLoading;

  return {
    treasuryAccount: relay.treasuryAccount,
    relayChainTreasuryBalance: relay.free,
    isRelayChainTreasuryBalanceLoading: relay.isLoading,
    totalNativeFree: isNativeLoading ? "0" : sumBalances(relay.free, hub.free),
    isNativeLoading,
    totalUsdtBalance: usdt.total,
    isUsdtLoading: usdt.isLoading,
    totalUsdcBalance: usdc.total,
    isUsdcLoading: usdc.isLoading,
  };
}
