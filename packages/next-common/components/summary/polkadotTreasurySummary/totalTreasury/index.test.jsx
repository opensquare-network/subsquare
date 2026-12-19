import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import TotalTreasury from "./index";
import Treasury from "../treasury";
import KusamaTotal from "../../kusamaTreasurySummary/totalTreasury";
import KusamaTreasury from "../../kusamaTreasurySummary/treasury";

let balances;
vi.mock("next-common/context/treasury/polkadotTreasury", () => ({
  usePolkadotTreasury: () => balances,
}));
vi.mock("next-common/context/treasury/kusamaTreasury", () => ({
  useKusamaTreasuryContext: () => balances,
}));
vi.mock("../context/treasuryOnHydration", () => ({
  useHydrationTreasurySummary: () => ({ dot: "5" }),
}));
vi.mock("next-common/context/nav", () => ({ useNavCollapsed: () => [false] }));
vi.mock("next-common/context/chain", () => ({ useChain: () => "polkadot" }));
vi.mock("next-common/hooks/treasury/useAssetHubTreasuryBalance", () => ({
  StatemintTreasuryAccount: "dot",
  KusamaAssetHubAccount: "ksm",
}));
vi.mock("next-common/utils", () => ({ cn: () => "", toPrecision: String }));
vi.mock("next-common/components/styled/addressLinks", () => ({
  default: () => null,
}));
vi.mock("next-common/components/summary/layout/item", () => ({
  default: ({ children }) => children,
}));
vi.mock("next-common/components/common/loadableContent", () => ({
  default: ({ isLoading, children }) => (isLoading ? "loading" : children),
}));
vi.mock("../common/fiatPriceLabel", () => ({
  default: ({ free }) => `$${free}`,
}));
vi.mock("../../kusamaTreasurySummary/common/fiatPriceLabel", () => ({
  default: ({ free }) => `$${free}`,
}));
vi.mock("../common/nativeTokenSymbolAsset", () => ({ default: () => null }));
vi.mock("../common/tokenSymbolAsset", () => ({ default: () => null }));

beforeEach(() => {
  vi.stubGlobal("React", React);
  balances = {
    dotTreasuryTotalBalance: "0",
    dotTreasuryTotalUsdtBalance: "0",
    dotTreasuryTotalUsdcBalance: "0",
    fellowshipTreasuryDotBalance: "0",
    fellowshipSalaryUsdtBalance: "0",
    dotTreasuryBalanceOnBounties: "0",
  };
});
afterEach(() => vi.unstubAllGlobals());

it.each([
  "dotTreasuryTotalBalance",
  "dotTreasuryTotalUsdtBalance",
  "dotTreasuryTotalUsdcBalance",
])("hides incomplete amounts if %s fails", (field) => {
  balances[field] = null;
  expect(renderToStaticMarkup(<Treasury />)).toBe("-");
  expect(renderToStaticMarkup(<TotalTreasury />)).toBe("-");
});

it("distinguishes loading, confirmed zero and unavailable Fellowship balances", () => {
  balances.isDotTreasuryTotalBalanceLoading = true;
  expect(renderToStaticMarkup(<TotalTreasury />)).toBe("loading");
  balances.isDotTreasuryTotalBalanceLoading = false;
  expect(renderToStaticMarkup(<TotalTreasury />)).toContain("$5");
  balances.fellowshipSalaryUsdtBalance = null;
  expect(renderToStaticMarkup(<TotalTreasury />)).toBe("-");
  expect(renderToStaticMarkup(<Treasury />)).toContain("$0");
});

it("excludes incomplete Kusama totals when the shared Asset Hub lookup fails", () => {
  balances.nativeTreasuryBalanceOnRelayChain = "12";
  balances.nativeTreasuryBalanceOnAssetHub = null;
  balances.loansHydrationNativeBalance = 0;
  expect(renderToStaticMarkup(<KusamaTotal />)).toBe("-");
  expect(renderToStaticMarkup(<KusamaTreasury />)).toBe("-");
  balances.nativeTreasuryBalanceOnAssetHub = "0";
  expect(renderToStaticMarkup(<KusamaTotal />)).toContain("$12");
  expect(renderToStaticMarkup(<KusamaTreasury />)).toContain("$12");
});
