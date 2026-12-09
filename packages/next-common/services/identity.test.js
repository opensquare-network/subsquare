import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  clearCachedIdentities,
  fetchIdentities,
  fetchIdentity,
  getCachedIdentity,
} from "./identityLoader";

function createIdentityResponse(addresses, displayPrefix = "identity") {
  return {
    ok: true,
    json: async () =>
      addresses.map((address) => ({
        address,
        info: { display: `${displayPrefix}-${address}` },
      })),
  };
}

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_IDENTITY_SERVER_HOST", "https://identity.test");
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("identity service", () => {
  it("deduplicates concurrent single and batch identity requests", async () => {
    const fetchMock = vi.fn(async (_url, options) => {
      const { addresses } = JSON.parse(options.body);
      return createIdentityResponse(addresses);
    });
    vi.stubGlobal("fetch", fetchMock);

    const singleRequest = fetchIdentity("polkadot", "dedupe-address-1");
    const duplicateRequest = fetchIdentity("polkadot", "dedupe-address-1");
    const batchRequest = fetchIdentities("polkadot", [
      "dedupe-address-1",
      "dedupe-address-2",
    ]);
    const [single, duplicate, identities] = await Promise.all([
      singleRequest,
      duplicateRequest,
      batchRequest,
    ]);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(single).toBe(duplicate);
    expect(identities.get("dedupe-address-1")).toBe(single);
    expect(identities.get("dedupe-address-2")?.info?.display).toBe(
      "identity-dedupe-address-2",
    );
  });

  it("does not cache request failures and allows retrying", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new Error("network error"))
      .mockImplementationOnce(async (_url, options) => {
        const { addresses } = JSON.parse(options.body);
        return createIdentityResponse(addresses);
      });
    vi.stubGlobal("fetch", fetchMock);

    const failedIdentity = await fetchIdentity("polkadot", "retry-address");
    const retriedIdentity = await fetchIdentity("polkadot", "retry-address");

    expect(failedIdentity).toBeNull();
    expect(retriedIdentity?.info?.display).toBe("identity-retry-address");
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("caches a successful response with no identity", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => [],
    });
    vi.stubGlobal("fetch", fetchMock);

    await fetchIdentity("polkadot", "missing-address");
    await fetchIdentity("polkadot", "missing-address");

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("does not let an invalidated request overwrite fresh cache data", async () => {
    let resolveStaleRequest;
    const staleResponse = new Promise((resolve) => {
      resolveStaleRequest = resolve;
    });
    const fetchMock = vi
      .fn()
      .mockReturnValueOnce(staleResponse)
      .mockImplementationOnce(async (_url, options) => {
        const { addresses } = JSON.parse(options.body);
        return createIdentityResponse(addresses, "fresh");
      });
    vi.stubGlobal("fetch", fetchMock);

    const staleIdentityPromise = fetchIdentity(
      "polkadot",
      "invalidate-address",
    );
    await Promise.resolve();
    expect(fetchMock).toHaveBeenCalledTimes(1);

    clearCachedIdentities(
      [{ chain: "polkadot", address: "invalidate-address" }],
      true,
    );
    const freshIdentity = await fetchIdentity("polkadot", "invalidate-address");

    resolveStaleRequest(
      createIdentityResponse(["invalidate-address"], "stale"),
    );
    await staleIdentityPromise;

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(freshIdentity?.info?.display).toBe("fresh-invalidate-address");
    expect(
      getCachedIdentity("polkadot", "invalidate-address")?.info?.display,
    ).toBe("fresh-invalidate-address");
  });
});
