import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useChain } from "next-common/context/chain";
import { useTreasuryAssetBalance } from "next-common/hooks/treasury/useAssetBalance";
import useFellowshipBalance from "next-common/hooks/treasury/useAssetHubTreasuryBalanceFromCollectives";
import useUSDxBalanceField from "./useUSDxBalanceField";

vi.mock("next-common/context/chain", () => ({ useChain: vi.fn() }));
vi.mock("next-common/utils/viewfuncs", () => ({}));
vi.mock("next-common/utils/estimateBlocksTimeV2", () => ({}));
vi.mock("next-common/context/treasury", () => ({
  TreasuryProvider: ({ children }) => children,
}));
vi.mock("next-common/hooks/treasury/useAssetBalance", () => ({
  useTreasuryAssetBalance: vi.fn(),
}));
vi.mock(
  "next-common/hooks/treasury/useAssetHubTreasuryBalanceFromCollectives",
  () => ({ default: vi.fn() }),
);
vi.mock("next-common/components/popup/fields/usdxBalanceField", () => ({
  default: ({ symbolOptions, status }) => (
    <div data-options={symbolOptions?.join(",")}>{status}</div>
  ),
}));
vi.mock("next-common/components/loading", () => ({ default: () => "loading" }));
vi.mock("next-common/components/valueDisplay", () => ({
  default: ({ value, symbol }) => `${value} ${symbol}`,
}));

function Field() {
  return useUSDxBalanceField().component;
}

beforeEach(() => vi.stubGlobal("React", React));
afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

it("keeps the default stablecoin options and only requests the page treasury", () => {
  useChain.mockReturnValue("polkadot");
  useTreasuryAssetBalance.mockReturnValue({
    balance: "1234567",
    decimals: 6,
    loading: false,
  });
  const markup = renderToStaticMarkup(<Field />);
  expect(markup).not.toContain("data-options");
  expect(markup).toContain("1.234567 USDT");
  expect(useFellowshipBalance).not.toHaveBeenCalled();
});

it("selects only HOLLAR for Collectives and formats the Fellowship balance without rounding", () => {
  useChain.mockReturnValue("collectives");
  useFellowshipBalance.mockReturnValue({
    balance: "1000000000000000001",
    decimals: 18,
    loading: false,
  });
  const markup = renderToStaticMarkup(<Field />);
  expect(markup).toMatch(/data-options="HOLLAR"/);
  expect(markup).toContain("1.000000000000000001 HOLLAR");
  expect(useTreasuryAssetBalance).not.toHaveBeenCalled();
});

it.each([
  [true, 0, "loading"],
  [false, null, "Unavailable"],
  [false, 0, "0 HOLLAR"],
])("shows loading=%s and balance=%s as %s", (loading, balance, text) => {
  useChain.mockReturnValue("collectives");
  useFellowshipBalance.mockReturnValue({ balance, loading, decimals: 18 });
  const markup = renderToStaticMarkup(<Field />);
  expect(markup).toContain(text);
  expect(markup).not.toContain("NaN");
});
