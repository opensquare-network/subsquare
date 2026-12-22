"use client";

import {
  createContext,
  createElement,
  useContext,
  useEffect,
  useState,
} from "react";
import { createSdkContext } from "@galacticcouncil/sdk";
import { ApiPromise, WsProvider } from "@polkadot/api";
import getChainSettings from "next-common/utils/consts/settings";
import Chains from "next-common/utils/consts/chains";

const HydrationSDKContext = createContext(null);
const INITIALIZING = {
  api: null,
  sdk: null,
  isInitializing: true,
  error: null,
};
const INITIALIZATION_TIMEOUT = 30_000;

async function destroySdk(sdk) {
  try {
    await sdk.destroy?.();
  } catch (error) {
    console.error("Failed to destroy Hydration SDK", error);
  }
}

async function disconnect(api, provider) {
  // A ready API owns its transport. Before readiness we only have the provider.
  if (api) {
    try {
      await api.disconnect();
      return;
    } catch (error) {
      console.error("Failed to disconnect Hydration API", error);
    }
  }
  try {
    await provider?.disconnect();
  } catch (error) {
    console.error("Failed to disconnect Hydration provider", error);
  }
}

function initialize(setState) {
  let closed = false;
  let provider, api, sdk;
  const timeout = setTimeout(
    () => fail("Hydration connection timed out."),
    INITIALIZATION_TIMEOUT,
  );

  function close() {
    if (closed) return;
    closed = true;
    clearTimeout(timeout);
    if (sdk) destroySdk(sdk);
    disconnect(api, provider);
  }

  function fail(error) {
    if (closed) return;
    close();
    setState({ ...INITIALIZING, isInitializing: false, error });
  }

  async function connect() {
    const endpoints = getChainSettings(Chains.hydradx)?.endpoints;
    const urls = endpoints?.map((item) => item?.url?.trim()).filter(Boolean);
    if (!urls?.length) return fail("No Hydration nodes are configured.");

    provider = new WsProvider(urls, 1000);
    api = await ApiPromise.create({ provider, throwOnConnect: true });
    if (closed) return disconnect(api);
    if (!api) return fail("Unable to connect to Hydration.");

    sdk = await createSdkContext(api);
    if (!sdk) return fail("Unable to initialize the Hydration SDK.");
    if (closed) return destroySdk(sdk);
    clearTimeout(timeout);
    setState({ api, sdk, isInitializing: false, error: null });
  }

  connect().catch((error) => {
    if (closed) return;
    console.error("Failed to initialize Hydration SDK", error);
    fail(
      api
        ? "Unable to initialize the Hydration SDK."
        : "Unable to connect to Hydration.",
    );
  });
  return close;
}

export function HydrationSDKProvider({ children, fallback: Fallback }) {
  const [state, setState] = useState(INITIALIZING);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => initialize(setState), [attempt]);

  function retry() {
    setState(INITIALIZING);
    setAttempt((value) => value + 1);
  }

  return createElement(
    HydrationSDKContext.Provider,
    { value: { ...state, retry } },
    Fallback && !state.sdk
      ? createElement(Fallback, { error: state.error, retry })
      : children,
  );
}

export function useHydrationSDKContext() {
  return useContext(HydrationSDKContext);
}

export function useHydrationApi() {
  return useHydrationSDKContext().api;
}

export function useHydrationSDK() {
  return useHydrationSDKContext().sdk;
}
