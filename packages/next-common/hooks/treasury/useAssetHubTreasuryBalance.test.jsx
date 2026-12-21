// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import useAssetHubTreasuryBalance, {
  useAssetHubAssetBalance,
  KusamaAssetHubAccount,
} from "./useAssetHubTreasuryBalance";
import useAssetHubTreasuryBalanceFromCollectives from "./useAssetHubTreasuryBalanceFromCollectives";
import { useTreasuryAssetBalance } from "./useAssetBalance";

let root, renders, hub, page, chain;
vi.mock("next-common/context/chain", () => ({
  useChain: () => chain,
  useChainSettings: () =>
    chain === "kusama"
      ? { symbol: "KSM", decimals: 12 }
      : { symbol: "DOT", decimals: 10 },
}));
vi.mock("next-common/hooks/chain/useAssetHubApi", () => ({
  useAssetHubApi: () => hub,
}));
vi.mock("next-common/context/api", () => ({ useContextApi: () => page }));
vi.mock("next-common/utils/hooks/useTreasuryFree", () => ({
  useTreasuryAccount: () => "page-treasury",
}));
vi.mock("next-common/utils/treasury/multiAssetBounty/assetKind", () => ({
  ASSET_TYPE: { native: "native", assets: "assets" },
}));

const treasury = "14xmwinmCEz6oRrFdczHKqHgWNMiCysE2KrA4jXXAAM1Eogk";
const fellowship = "16VcQSRcMFy6ZHVjBvosKmo7FKqTb8ZATChDYo8ibutzLnos";
const hollar = {
  parents: 1,
  interior: { X2: [{ Parachain: 2034 }, { GeneralIndex: 222 }] },
};
const amount = "123456789012345678901234567890";
const codec = (value) => ({ toJSON: () => value });

function createApi() {
  const asset = () => ({
    account: vi.fn().mockResolvedValue(codec({ balance: amount })),
  });
  return {
    query: {
      assets: asset(),
      foreignAssets: asset(),
      system: {
        account: vi.fn().mockResolvedValue(codec({ data: { free: "42" } })),
      },
    },
  };
}

function Probe({ useBalance, args }) {
  renders.push(useBalance(...args));
  return null;
}
async function show(useBalance, ...args) {
  renders = [];
  await act(async () =>
    root.render(<Probe useBalance={useBalance} args={args} />),
  );
  return renders.at(-1);
}
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  root = createRoot(document.createElement("div"));
  chain = "polkadot";
  hub = createApi();
  page = createApi();
});
afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
});

it.each([
  ["USDT", 1984],
  ["USDC", 1337],
])("reads %s by ID for the Polkadot Asset Hub treasury", async (symbol, id) => {
  expect(await show(useAssetHubTreasuryBalance, symbol)).toMatchObject({
    balance: amount,
    decimals: 6,
    loading: false,
  });
  await show(useAssetHubTreasuryBalance, symbol);
  expect(hub.query.assets.account).toHaveBeenCalledExactlyOnceWith(
    id,
    treasury,
  );
  expect(hub.query.foreignAssets.account).not.toHaveBeenCalled();
});

it("queries HOLLAR by location for the Fellowship on Asset Hub, preserving 18 decimals", async () => {
  chain = "collectives";
  expect(
    await show(useAssetHubTreasuryBalanceFromCollectives, "HOLLAR"),
  ).toMatchObject({ balance: amount, decimals: 18, loading: false });
  expect(hub.query.foreignAssets.account).toHaveBeenCalledExactlyOnceWith(
    hollar,
    fellowship,
  );
  expect(hub.query.assets.account).not.toHaveBeenCalled();
  expect(page.query.foreignAssets.account).not.toHaveBeenCalled();
});

it("reads the Fellowship's USDC with its own address and treats an absent record as zero", async () => {
  chain = "collectives";
  hub.query.assets.account.mockResolvedValue(codec(null));
  expect(
    await show(useAssetHubTreasuryBalanceFromCollectives, "USDC"),
  ).toMatchObject({ balance: 0, decimals: 6, loading: false });
  expect(hub.query.assets.account).toHaveBeenCalledExactlyOnceWith(
    1337,
    fellowship,
  );
});

it.each([
  ["polkadot", "DOT", 10],
  ["kusama", "KSM", 12],
])(
  "keeps native %s reads on the page treasury",
  async (network, symbol, decimals) => {
    chain = network;
    expect(await show(useTreasuryAssetBalance, symbol)).toMatchObject({
      balance: "42",
      decimals,
      loading: false,
    });
    expect(page.query.system.account).toHaveBeenCalledExactlyOnceWith(
      "page-treasury",
    );
    expect(hub.query.system.account).not.toHaveBeenCalled();
  },
);

it("keeps the Kusama account separate and skips the Polkadot asset lookup", async () => {
  chain = "kusama";
  expect(KusamaAssetHubAccount).toBe(
    "HWZmQq6zMMk7TxixHfseFT2ewicT6UofPa68VCn3gkXrdJF",
  );
  await show(useAssetHubTreasuryBalance, "USDT");
  expect(hub.query.assets.account).not.toHaveBeenCalled();
});

it("drops the previous balance and precision on the first render of a new symbol", async () => {
  const pending = Promise.withResolvers();
  hub.query.foreignAssets.account.mockReturnValueOnce(pending.promise);
  await show(useAssetHubAssetBalance, "alice", "USDC");
  await show(useAssetHubAssetBalance, "alice", "HOLLAR");
  expect(renders[0]).toEqual({ loading: true, balance: 0, decimals: 18 });
  await act(async () => pending.resolve(codec({ balance: "13" })));
  expect(renders.at(-1)).toEqual({
    loading: false,
    balance: "13",
    decimals: 18,
  });
});

it("starts a fresh read on A → B → A and ignores the late B balance", async () => {
  const pending = Promise.withResolvers();
  await show(useAssetHubAssetBalance, "alice", "USDT");
  hub.query.assets.account.mockReturnValueOnce(pending.promise);
  await show(useAssetHubAssetBalance, "bob", "USDT");
  await show(useAssetHubAssetBalance, "alice", "USDT");
  expect(renders[0]).toMatchObject({ loading: true, balance: 0 });
  expect(hub.query.assets.account).toHaveBeenCalledTimes(3);
  await act(async () => pending.resolve(codec({ balance: "old" })));
  expect(renders.at(-1).balance).toBe(amount);
});

it("waits for the new Asset Hub API and ignores a late failure from the previous one", async () => {
  const pending = Promise.withResolvers();
  hub.query.foreignAssets.account.mockReturnValueOnce(pending.promise);
  await show(useAssetHubTreasuryBalanceFromCollectives, "HOLLAR");
  hub = null;
  expect(
    await show(useAssetHubTreasuryBalanceFromCollectives, "HOLLAR"),
  ).toMatchObject({ loading: true, balance: 0 });
  hub = createApi();
  await show(useAssetHubTreasuryBalanceFromCollectives, "HOLLAR");
  await act(async () => {
    pending.reject(new Error("old node"));
  });
  expect(renders.at(-1)).toEqual({
    balance: amount,
    decimals: 18,
    loading: false,
  });
});

it.each([
  ["", "USDC"],
  ["alice", "UNKNOWN"],
  ["alice", ""],
])(
  "settles without a read for account '%s' and symbol '%s'",
  async (account, symbol) => {
    await show(useAssetHubAssetBalance, "alice", "USDT");
    expect(await show(useAssetHubAssetBalance, account, symbol)).toMatchObject({
      loading: false,
      balance: null,
    });
    expect(hub.query.assets.account).toHaveBeenCalledTimes(1);
    expect(hub.query.foreignAssets.account).not.toHaveBeenCalled();
  },
);

it.each([
  ["USDT", "assets", 6],
  ["HOLLAR", "foreignAssets", 18],
])(
  "distinguishes %s read failures from zero and recovers on a new API",
  async (symbol, storage, decimals) => {
    hub.query[storage].account.mockRejectedValueOnce(new Error("offline"));
    expect(await show(useAssetHubTreasuryBalance, symbol)).toEqual({
      balance: null,
      decimals,
      loading: false,
    });
    hub = createApi();
    expect(await show(useAssetHubTreasuryBalance, symbol)).toEqual({
      balance: amount,
      decimals,
      loading: false,
    });
  },
);

it("isolates the page treasury across API and symbol changes without opening another Hub read", async () => {
  await show(useTreasuryAssetBalance, "USDT");
  expect(page.query.assets.account).toHaveBeenCalledExactlyOnceWith(
    1984,
    "page-treasury",
  );
  page = createApi();
  page.query.assets.account.mockRejectedValueOnce(new Error("offline"));
  expect(await show(useTreasuryAssetBalance, "USDC")).toEqual({
    balance: null,
    loading: false,
    decimals: 6,
  });
  expect(renders[0]).toMatchObject({ balance: 0, loading: true });
  expect(page.query.assets.account).toHaveBeenCalledExactlyOnceWith(
    1337,
    "page-treasury",
  );
  expect(hub.query.assets.account).not.toHaveBeenCalled();
});
