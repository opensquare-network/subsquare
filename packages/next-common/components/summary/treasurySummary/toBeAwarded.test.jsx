import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ToBeAwardedItem } from "./index";
import PolkadotStatus from "../polkadotTreasurySummary/treasuryStatus";
import KusamaStatus from "../kusamaTreasurySummary/treasuryStatus";

let amount;
vi.mock("next-common/hooks/useToBeAwarded", () => ({ default: () => amount }));
vi.mock("next-common/hooks/useToBeAwardedWithPapi", () => ({
  default: () => amount,
}));
vi.mock("next-common/context/chain", () => ({
  useChainSettings: () => ({ decimals: 10, symbol: "DOT" }),
}));
vi.mock("next-common/context/api", () => ({}));
vi.mock("next-common/context/papi", () => ({}));
vi.mock("next-common/context/treasury/polkadotTreasury", () => ({
  usePolkadotTreasury: () => ({}),
}));
vi.mock("next-common/context/treasury/kusamaTreasury", () => ({
  useKusamaTreasuryContext: () => ({}),
}));
vi.mock("next-common/utils", () => ({ toPrecision: String }));
vi.mock("next-common/utils/chain", () => ({}));
vi.mock("next-common/hooks/useFiatPrice", () => ({}));
vi.mock("next-common/utils/hooks/useTreasuryFree", () => ({}));
vi.mock("next-common/utils/hooks/useTreasuryFreeWithPapi", () => ({}));
vi.mock("next-common/components/summary/layout/layout", () => ({}));
vi.mock("next-common/components/summary/layout/item", () => ({
  default: ({ children }) => children,
}));
vi.mock("next-common/components/common/loadableContent", () => ({
  default: ({ isLoading, children }) => (isLoading ? "loading" : children),
}));
vi.mock(
  "next-common/components/treasury/status/summarys/spendPeriod",
  () => ({}),
);
vi.mock("next-common/components/valueDisplay", () => ({
  default: ({ value }) => `award ${value}`,
}));
vi.mock("./balanceWithFiat", () => ({
  default: ({ balance }) => `award ${balance}`,
}));
vi.mock("./nextBurn", () => ({}));
vi.mock("./useSpendPeriodSummary", () => ({ default: () => ({}) }));
vi.mock("./useSpendPeriodSummaryWithPapi", () => ({ default: () => ({}) }));
vi.mock("./spendPeriod", () => ({ default: () => "period" }));
vi.mock("../labelTips/spendPeriod", () => ({ default: () => null }));
vi.mock(
  "../polkadotTreasurySummary/treasuryStatus/spendPeriodCountdown",
  () => ({ default: () => null }),
);
vi.mock("../polkadotTreasurySummary/treasuryStatus/nextBurn", () => ({
  default: () => "burn",
}));

beforeEach(() => vi.stubGlobal("React", React));
afterEach(() => vi.unstubAllGlobals());

it.each([
  ["Polkadot", PolkadotStatus],
  ["Kusama", KusamaStatus],
  ["generic", ToBeAwardedItem],
])("%s renders failed awards separately from pending and zero", (_, Card) => {
  const render = () => renderToStaticMarkup(<Card />);
  amount = undefined;
  expect(render()).toBe("loading");
  amount = null;
  const failed = render();
  if (Card === ToBeAwardedItem) {
    expect(failed).toBe("-");
  } else {
    expect(failed).toContain(">-</span>");
    expect(failed).toContain(">burn</span>");
    expect(failed).toContain(">period</span>");
  }
  amount = 0n;
  expect(render()).toContain("award 0");
  amount = 7n;
  expect(render()).toContain("award 7");
});
