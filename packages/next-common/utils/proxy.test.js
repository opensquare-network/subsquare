import { afterEach, expect, it, vi } from "vitest";
import { checkProxy } from "./proxy";

afterEach(() => vi.unstubAllEnvs());

function check(chain, proxyType, delay = 0) {
  vi.stubEnv("NEXT_PUBLIC_CHAIN", chain);
  const proxies = async () => ({
    toJSON: () => [[{ delegate: "Bob", proxyType, delay }]],
  });
  return checkProxy({ query: { proxy: { proxies } } }, "Alice", "Bob");
}

it("accepts immediate Collectives proxy settings and shows the track ID", async () => {
  expect(await check("collectives", { track: 0 })).toEqual({
    proxyTypes: ["Track #0"],
    success: true,
  });
  expect((await check("collectives", { fellowship: null })).success).toBe(true);
  expect((await check("collectives", { track: 41 }, 2)).success).toBe(false);
  expect((await check("collectives", "Track")).success).toBe(false);
});

it("keeps Track grants out of other chains' governance settings", async () => {
  expect((await check("polkadot", { track: 41 })).success).toBe(false);
  expect((await check("polkadot", "Governance")).success).toBe(true);
});
