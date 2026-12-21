// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { fetchLiquidPools } from "./fetchLiquidPools";
import LiquidPools from "./index";

let root, container, renders, connection, chain, settings;
vi.mock("next-common/hooks/chain/useAssetHubApi", () => ({
  useAssetHubPapiConnection: () => connection,
}));
vi.mock("next-common/hooks/useAssetHubChain", () => ({
  useAssetHubChain: () => chain,
}));
vi.mock("next-common/context/chain", () => ({
  useChainSettings: () => settings,
}));
vi.mock("next-common/components/styled/containers/secondaryCard", () => ({
  SecondaryCard: ({ children }) => children,
}));
vi.mock("next-common/components/styled/containers/titleContainer", () => ({
  TitleContainer: ({ children }) => children,
}));
vi.mock("./fetchLiquidPools", () => ({ fetchLiquidPools: vi.fn() }));
vi.mock("./table/columns", () => ({ liquidPoolsColumnsDef: [] }));
vi.mock("./table", () => ({
  default: ({ pools, loading }) => {
    renders.push({ pools, loading });
    return loading ? "loading" : pools[0]?.owner ?? "empty";
  },
}));

async function render() {
  renders = [];
  await act(async () => root.render(<LiquidPools />));
}

beforeEach(() => {
  vi.stubGlobal("React", React);
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  root = createRoot(container);
  connection = { api: {}, client: {} };
  chain = "polkadot-assethub";
  settings = { symbol: "DOT", decimals: 10 };
  fetchLiquidPools.mockReset().mockResolvedValue([{ owner: "current" }]);
});

afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it.each([
  ["API", () => (connection.api = {})],
  ["client", () => (connection.client = {})],
  ["chain", () => (chain = "kusama-assethub")],
  ["symbol", () => (settings.symbol = "KSM")],
  ["decimals", () => (settings.decimals = 12)],
])(
  "hides old rows on the first render after changing %s",
  async (_, change) => {
    fetchLiquidPools.mockResolvedValueOnce([{ owner: "old" }]);
    await render();
    expect(container.textContent).toContain("old");
    change();
    await render();
    expect(renders[0]).toEqual({ loading: true, pools: null });
    expect(container.textContent).toContain("current");
  },
);

it("ignores a late rejection after switching back to the original API", async () => {
  const error = vi.spyOn(console, "error").mockImplementation(() => {});
  const original = connection.api;
  await render();
  const pending = Promise.withResolvers();
  fetchLiquidPools.mockReturnValueOnce(pending.promise);
  connection.api = {};
  await render();
  const [, signal] = fetchLiquidPools.mock.calls[1];
  connection.api = original;
  await render();
  expect(signal.aborted).toBe(true);
  expect(renders[0].loading).toBe(true);
  await act(async () => pending.reject(new Error("disconnected")));
  expect(error).not.toHaveBeenCalled();
  expect(container.textContent).toContain("current");
});

it("shows a read failure without a zero count and recovers to an empty list", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  fetchLiquidPools.mockRejectedValueOnce(new Error("offline"));
  await render();
  expect(container.querySelector("[role=alert]")?.textContent).toBe(
    "Failed to load liquidity pools.",
  );
  expect(container.textContent).not.toContain("0");
  expect(container.textContent).not.toContain("empty");

  connection.client = {};
  fetchLiquidPools.mockResolvedValueOnce([]);
  await render();
  expect(container.querySelector("[role=alert]")).toBeNull();
  expect(container.textContent).toContain("empty");
  expect(container.textContent).toContain("0");
});
