import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";
import Bounties from "./index";
import MultiAssetBounties from "../multiAssetBounties";
import TotalTreasury from "../totalTreasury";
import BigNumber from "bignumber.js";

let treasury;
vi.mock("next-common/context/treasury/polkadotTreasury", () => ({
  usePolkadotTreasury: () => treasury,
}));
vi.mock("../context/treasuryOnHydration", () => ({
  useHydrationTreasurySummary: () => ({}),
}));
vi.mock("next-common/context/nav", () => ({ useNavCollapsed: () => [false] }));
vi.mock("next-common/context/chain", () => ({
  useChainSettings: () => ({ symbol: "DOT" }),
}));
vi.mock("next-common/utils", () => ({
  cn: () => "",
  toPrecision: (value, decimals) =>
    new BigNumber(value).shiftedBy(-decimals).toFixed(),
}));
vi.mock("next-common/components/summary/layout/item", () => ({
  default: ({ title, children }) => (
    <>
      {title}
      {children}
    </>
  ),
}));
vi.mock("next-common/components/link", () => ({
  default: ({ children }) => children,
}));
vi.mock("next-common/components/tooltip", () => ({
  default: ({ children }) => children,
}));
vi.mock("next-common/components/common/loadableContent", () => ({
  default: ({ isLoading, children }) => (isLoading ? "loading" : children),
}));
vi.mock("../common/fiatPriceLabel", () => ({
  default: ({ free }) => `$${free}`,
}));
vi.mock("../common/nativeTokenSymbolAsset", () => ({
  default: ({ free }) => `${free} DOT`,
}));
vi.mock("../common/tokenSymbolAsset", () => ({
  default: ({ amount, symbol }) => `${amount} ${symbol}`,
}));

afterEach(() => vi.unstubAllGlobals());

it("distinguishes loading, unavailable and zero multi-asset balances", () => {
  vi.stubGlobal("React", React);
  const render = () => renderToStaticMarkup(<MultiAssetBounties />);
  treasury = {
    isMultiAssetBountiesTotalByAssetLoading: true,
    multiAssetBountiesCount: null,
    multiAssetBountiesTotalByAsset: null,
  };
  expect(render()).toBe("Multi-Asset Bountiesloading");
  treasury.isMultiAssetBountiesTotalByAssetLoading = false;
  expect(render()).toBe("Multi-Asset Bounties-");
  treasury.multiAssetBountiesCount = 2;
  expect(render()).toContain("<span>2</span>-");
  treasury.multiAssetBountiesCount = 0;
  treasury.multiAssetBountiesTotalByAsset = {};
  expect(render()).toContain("$0");
  treasury.multiAssetBountiesCount = 2;
  treasury.multiAssetBountiesTotalByAsset = {
    USDT: { symbol: "USDT", decimals: 6, total: new BigNumber(1250000) },
    DOT: { symbol: "DOT", decimals: 10, total: new BigNumber(0) },
  };
  expect(render()).toContain("1.25 USDT");
  expect(render()).toContain("0 DOT");
});

it("hides both amounts on failure but keeps a confirmed empty list and treasury total visible", () => {
  vi.stubGlobal("React", React);
  treasury = {
    dotTreasuryTotalBalance: "50",
    dotTreasuryTotalUsdtBalance: "0",
    dotTreasuryTotalUsdcBalance: "0",
    dotTreasuryBalanceOnBounties: null,
    bountiesCount: null,
    isDotTreasuryBalanceOnBountiesLoading: true,
  };
  expect(renderToStaticMarkup(<Bounties />)).toBe("Bountiesloading");
  expect(renderToStaticMarkup(<TotalTreasury />)).toBe("Totalloading");
  treasury.isDotTreasuryBalanceOnBountiesLoading = false;
  expect(renderToStaticMarkup(<Bounties />)).toBe("Bounties-");
  expect(renderToStaticMarkup(<TotalTreasury />)).toBe("Total-");
  treasury.bountiesCount = 2;
  expect(renderToStaticMarkup(<Bounties />)).toContain("<span>2</span>-");
  treasury.dotTreasuryBalanceOnBounties = "0";
  treasury.bountiesCount = 0;
  expect(renderToStaticMarkup(<Bounties />)).toContain("0 DOT");
  expect(renderToStaticMarkup(<TotalTreasury />)).toContain("50 DOT");
});
