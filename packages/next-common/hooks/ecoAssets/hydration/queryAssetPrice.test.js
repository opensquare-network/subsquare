import { expect, it, vi } from "vitest";
import { RouteNotFound, TradeRouter } from "@galacticcouncil/sdk";
import BigNumber from "bignumber.js";
import { fetchAssetPrices } from "next-common/hooks/hydrationTreasuryAssets/valuation";
import {
  NO_ROUTE,
  PRICE_FAILED,
  queryAssetPrice,
  queryProfilePrice,
} from "./queryAssetPrice";

it("distinguishes disconnected pools from a pool service failure in the installed SDK", async () => {
  const pools = [
    ["2", "1"],
    ["10", "3"],
  ].map((ids, i) => ({
    type: "Xyk",
    address: String(i),
    tokens: ids.map((id) => ({ id, decimals: 0, balance: "200" })),
  }));
  const disconnected = new TradeRouter({ getPools: async () => pools });
  const offline = new Error("offline");
  const unavailable = new TradeRouter({
    getPools: async () => {
      throw offline;
    },
  });
  for (const router of [disconnected, unavailable]) {
    expect(await router.getBestSpotPrice("2", "10")).toBeUndefined();
  }
  await expect(
    disconnected.getMostLiquidRoute("2", "10"),
  ).rejects.toBeInstanceOf(RouteNotFound);
  await expect(unavailable.getMostLiquidRoute("2", "10")).rejects.toBe(offline);
  expect(await queryProfilePrice({ api: { router: disconnected } }, "2")).toBe(
    NO_ROUTE,
  );
  expect(await queryProfilePrice({ api: { router: unavailable } }, "2")).toBe(
    PRICE_FAILED,
  );
});

it.each([[undefined], [[]], [[{}]]])(
  "treats an inconclusive route lookup (%j) as retryable",
  async (route) => {
    const router = {
      getBestSpotPrice: vi.fn(),
      getMostLiquidRoute: vi.fn(async () => route),
    };
    expect(await queryProfilePrice({ api: { router } }, "2")).toBe(
      PRICE_FAILED,
    );
    expect(router.getMostLiquidRoute).toHaveBeenCalledWith("2", "10");
  },
);

it.each([0, -1, Infinity, NaN])(
  "does not treat invalid price %s as an absent route",
  async (value) => {
    const router = {
      getBestSpotPrice: async () => ({ amount: BigNumber(value), decimals: 0 }),
      getMostLiquidRoute: vi.fn(),
    };
    expect(await queryProfilePrice({ api: { router } }, "2")).toBe(
      PRICE_FAILED,
    );
    expect(router.getMostLiquidRoute).not.toHaveBeenCalled();
  },
);

it("keeps Treasury's scalar price and positive-only map without extra route calls", async () => {
  const router = {
    getMostLiquidRoute: vi.fn(),
    getBestSpotPrice: vi.fn(async (id) =>
      id === "2"
        ? { amount: BigNumber("1234567890123456"), decimals: 12 }
        : undefined,
    ),
  };
  const sdk = { api: { router } };
  expect(await queryAssetPrice(sdk, "2")).toBe("1234.5678901235");
  expect(await queryAssetPrice(sdk, "3")).toBeNaN();
  const prices = await fetchAssetPrices(sdk, ["2", "3", "10", "2"]);
  expect([...prices.keys()].sort()).toEqual(["10", "2"]);
  expect(prices.get("10").toString()).toBe("1");
  expect(router.getMostLiquidRoute).not.toHaveBeenCalled();
});
