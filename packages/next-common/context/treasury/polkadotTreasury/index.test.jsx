// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { expect, it, vi } from "vitest";
import {
  StatemintFellowShipTreasuryAccount,
  StatemintTreasuryAccount,
} from "next-common/hooks/treasury/useAssetHubTreasuryBalance";
import { StatemintFellowShipSalaryAccount } from "./hooks/useQueryFellowshipSalaryBalance";
import PolkadotTreasuryProvider, { usePolkadotTreasury } from "./index";

vi.mock("next-common/context/chain", () => ({
  useChain: () => "polkadot",
  useChainSettings: () => ({ decimals: 10, symbol: "DOT" }),
}));
vi.mock("next-common/utils/isEvmChain", () => ({ default: () => false }));
vi.mock("next-common/services/address", () => ({
  encodeAddressToChain: () => "relay-treasury",
}));
vi.mock("next-common/context/treasury", () => ({
  useTreasuryPapiPallet: () => "Treasury",
}));
vi.mock("next-common/context/papi", () => ({
  useContextPapi: () => ({ api: relay }),
}));
vi.mock("next-common/hooks/chain/useAssetHubApi", () => ({
  useAssetHubPapi: () => assetHub,
}));
vi.mock("./hooks/useQueryBountiesData", () => ({
  useQueryBounties: () => ({}),
  useBountiesTotalBalance: () => ({}),
}));
vi.mock("./hooks/useQueryMultiAssetBountiesData", () => ({
  useQueryMultiAssetsBounties: () => ({}),
  useMultiAssetsBountiesTotalBalance: () => ({}),
}));

const readRelayDot = vi.fn(async () => ({ data: { free: 11n } }));
const relay = {
  query: {
    System: { Account: { getValue: readRelayDot } },
    Assets: { Account: { getValue: async () => ({ balance: 5n }) } },
  },
};
const readAssetHubDot = vi.fn(async (address) => ({
  data: { free: address === StatemintTreasuryAccount ? 23n : 7n },
}));
const balances = { 1984: 2n, 1337: 3n };
const assetHub = {
  query: {
    System: { Account: { getValue: readAssetHubDot } },
    Assets: {
      Account: {
        getValue: async (id, address) => ({
          balance:
            address === StatemintFellowShipSalaryAccount ? 17n : balances[id],
        }),
      },
      Metadata: { getValue: async () => ({ decimals: 6 }) },
    },
  },
};

it("reads DOT once per Asset Hub account and keeps Fellowship separate from treasury totals", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const root = createRoot(document.createElement("div"));
  let treasury;
  function Consumer() {
    treasury = usePolkadotTreasury();
    return null;
  }

  try {
    await act(async () => {
      root.render(
        <PolkadotTreasuryProvider>
          <Consumer />
        </PolkadotTreasuryProvider>,
      );
    });
    expect(treasury).toMatchObject({
      treasuryAccount: "relay-treasury",
      nativeTreasuryBalanceOnRelayChain: "11",
      isRelayChainTreasuryBalanceLoading: false,
      dotTreasuryTotalBalance: "34",
      isDotTreasuryTotalBalanceLoading: false,
      dotTreasuryTotalUsdtBalance: "7",
      dotTreasuryTotalUsdcBalance: "8",
      fellowshipTreasuryDotBalance: "7",
      isFellowshipTreasuryDotBalanceLoading: false,
      fellowshipSalaryUsdtBalance: "17",
    });
    expect(readRelayDot).toHaveBeenCalledExactlyOnceWith(
      treasury.treasuryAccount,
    );
    const accounts = readAssetHubDot.mock.calls.map(([address]) => address);
    expect(accounts.sort()).toEqual(
      [StatemintTreasuryAccount, StatemintFellowShipTreasuryAccount].sort(),
    );
  } finally {
    act(() => root.unmount());
    vi.unstubAllGlobals();
  }
});
