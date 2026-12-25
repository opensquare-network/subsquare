// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import ValueFiatPriceDisplay from "next-common/components/postList/common/valueFiatPriceDisplay";
import {
  useFiatPriceBySymbol,
  useFiatPriceBySymbolSnapshot,
  useFiatPriceSnapshot,
} from "next-common/hooks/useFiatPrice";
import {
  FiatPriceProvider,
  NativeTokenPriceProvider,
  useFiatPrice,
  useNativeTokenPrice,
} from "./fiatPrice";

let chain, root, host;
const request = vi.fn();

vi.mock("next-common/context/chain", () => ({
  useChain: () => chain,
  useChainSettings: () => ({ symbol: "DOT", decimals: 10 }),
}));
vi.mock("next-common/utils", () => ({
  toPrecisionNumber: (value, decimals) => value / 10 ** decimals,
  abbreviateBigNumber: (value) => value.toString(),
}));
vi.mock("next-common/hooks/apollo", () => ({
  useDoTreasuryEcoLazyQuery(query) {
    const [result, setResult] = React.useState({ loading: true });
    const execute = React.useCallback(
      (options) => {
        const data = request(query.definitions[0].name.value, options);
        setResult({ data, loading: false });
      },
      [query],
    );
    return [execute, result];
  },
}));

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("React", React);
  host = document.createElement("div");
  root = createRoot(host);
  chain = "polkadot";
  request.mockReturnValue({
    treasuries: [
      { chain: "polkadot", price: 3 },
      { chain: "kusama", price: 5 },
      { chain: "bifrost", price: 7 },
    ],
  });
});

afterEach(() => {
  act(() => root.unmount());
  request.mockReset();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function Prices() {
  const live = useNativeTokenPrice();
  const { price, loading } = useFiatPrice();
  return `[live=${live ?? "-"}, snapshot=${loading ? "loading" : price}]`;
}

it("shares one layout poller across tooltips without overriding a nested snapshot", () => {
  chain = "collectives";
  const page = (
    <NativeTokenPriceProvider>
      <Prices />
      <ValueFiatPriceDisplay amount="20000000000" symbol="DOT" />
      <ValueFiatPriceDisplay amount="20000000000" symbol="USD" />
      <FiatPriceProvider>
        <Prices />
        <Prices />
      </FiatPriceProvider>
    </NativeTokenPriceProvider>
  );
  expect(renderToString(page)).toContain("[live=-, snapshot=loading]");
  expect(request).not.toHaveBeenCalled();
  act(() => root.render(page));
  expect(host.textContent).toBe(
    "[live=3, snapshot=loading]( ≈ $6 )[live=3, snapshot=3][live=3, snapshot=3]",
  );
  expect(request).toHaveBeenCalledTimes(2);
  expect(request).toHaveBeenCalledWith("GetTreasuries", undefined);

  request.mockReturnValue({ treasuries: [{ chain: "polkadot", price: 4 }] });
  act(() => vi.advanceTimersByTime(59999));
  expect(request).toHaveBeenCalledTimes(2);
  act(() => vi.advanceTimersByTime(1));
  expect(request).toHaveBeenCalledTimes(3);
  expect(host.textContent).toBe(
    "[live=4, snapshot=loading]( ≈ $8 )[live=4, snapshot=3][live=4, snapshot=3]",
  );
  act(() => root.render(null));
  act(() => vi.advanceTimersByTime(120000));
  expect(request).toHaveBeenCalledTimes(3);
});

it("stops polling on unsupported layouts and keeps direct snapshots independent", () => {
  function Snapshot() {
    const { price } = useFiatPriceSnapshot();
    return price ?? "missing";
  }
  function render(children) {
    act(() =>
      root.render(
        <NativeTokenPriceProvider>
          <Prices />
          {children}
        </NativeTokenPriceProvider>,
      ),
    );
  }
  chain = "kusama";
  render();
  expect(host.textContent).toBe("[live=5, snapshot=loading]");
  chain = "bifrost-polkadot";
  render();
  expect(host.textContent).toBe("[live=-, snapshot=loading]");
  expect(request).toHaveBeenCalledOnce();
  render(<Snapshot />);
  expect(host.textContent).toBe("[live=-, snapshot=loading]7");
  chain = "hydradx";
  render(<Snapshot />);
  expect(host.textContent).toBe("[live=-, snapshot=loading]missing");
  act(() => vi.advanceTimersByTime(120000));
  expect(request).toHaveBeenCalledTimes(2);
});

it("keeps symbol variables, fallbacks and polling separate from snapshots", () => {
  function Symbols({ symbol }) {
    const live = useFiatPriceBySymbol(symbol);
    const snapshot = useFiatPriceBySymbolSnapshot("USD");
    return JSON.stringify([live, snapshot]);
  }
  request.mockReturnValue({ prices: [{ symbol: "DOT", price: 9 }] });
  act(() => root.render(<Symbols symbol="DOT" />));
  expect(JSON.parse(host.textContent)).toEqual([
    { price: 9, isLoading: false },
    { price: 0, isLoading: false },
  ]);
  act(() => root.render(<Symbols symbol="KSM" />));
  act(() => vi.advanceTimersByTime(60000));
  expect(request.mock.calls).toEqual(
    ["DOT", "USD", "KSM", "KSM"].map((symbol) => [
      "GetPrice",
      { variables: { symbol } },
    ]),
  );
});
