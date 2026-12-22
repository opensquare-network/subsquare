import { getChainApi } from "../getChainApi";
import getChainSettings from "../consts/settings";
import Chains from "next-common/utils/consts/chains";
import { createConnectionPool } from "next-common/services/chain/connectionPool";
import { withRpcTimeout } from "next-common/services/chain/rpcTimeout";

const runtimeApiTypes = {
  PalletCurrenciesRpcRuntimeApiAccountData: {
    free: "Balance",
    reserved: "Balance",
    frozen: "Balance",
  },
};

const runtimeApiMethods = {
  CurrenciesApi: {
    account: {
      description: "Query account data for a specific currency",
      params: [
        { name: "account_id", type: "AccountId" },
        { name: "currency_id", type: "CurrencyId" },
      ],
      type: "PalletCurrenciesRpcRuntimeApiAccountData",
    },
  },
};

function registerTypes(api) {
  api.registry.register(runtimeApiTypes);
  api.registry.register(runtimeApiMethods);
  api.registry.register({
    XykLMDeposit: {
      shares: "u128",
      ammPoolId: "AccountId",
      yieldFarmEntries: "Vec<PalletLiquidityMiningYieldFarmEntry>",
    },
    OmnipoolLMDeposit: {
      shares: "u128",
      ammPoolId: "u32",
      yieldFarmEntries: "Vec<PalletLiquidityMiningYieldFarmEntry>",
    },
  });
}

async function disconnect(api) {
  try {
    await api?.disconnect();
  } catch (error) {
    console.warn("Failed to disconnect Hydration position API", error);
  }
}

async function connect(urls, signal) {
  if (!urls.length) throw new Error("Hydration endpoints not found");
  const attempt = new AbortController();
  const pending = getChainApi(urls, undefined, attempt.signal);
  try {
    const api = await withRpcTimeout(pending, signal);
    signal.throwIfAborted();
    registerTypes(api);
    return api;
  } catch (error) {
    attempt.abort();
    // The API may have won the race with cancellation or failed registration.
    pending.then(disconnect, () => {});
    throw error;
  }
}

// Only this pool owns APIs with the Hydration currency and deposit types.
const { acquire } = createConnectionPool(connect, disconnect);

export function acquireHydrationApi() {
  const endpoints = getChainSettings(Chains.hydradx)?.endpoints ?? [];
  return acquire(
    endpoints.map((item) => ({ url: item?.url?.trim() })),
    Chains.hydradx,
  );
}

// Direct callers have no release handle and expect a cached API for their lifetime.
let direct;
export async function getHydrationApi() {
  if (!direct) {
    direct = acquireHydrationApi();
    direct.promise.catch(() => {
      direct.release();
      direct = null;
    });
  }
  return direct.promise;
}
