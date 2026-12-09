import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  queryIdentityMap,
  queryIdentityMapWithFailures,
} from "./identityBatch";

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_IDENTITY_SERVER_HOST", "https://identity.test/");
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("queryIdentityMap", () => {
  it("queries identities in batches and returns them by address", async () => {
    const addresses = Array.from(
      { length: 201 },
      (_, index) => `address-${index}`,
    );
    const fetchMock = vi.fn(async (_url, options) => {
      const { addresses: requestedAddresses } = JSON.parse(options.body);
      return {
        ok: true,
        json: async () =>
          requestedAddresses.map((address) => ({
            address,
            info: { display: `identity-${address}` },
          })),
      };
    });
    vi.stubGlobal("fetch", fetchMock);

    const identities = await queryIdentityMap("polkadot", addresses);

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(identities.get("address-200")).toEqual({
      address: "address-200",
      info: { display: "identity-address-200" },
    });
  });

  it("returns null identities when a batch request fails", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("failed")));

    const identities = await queryIdentityMap("polkadot", ["address-1"]);

    expect(identities.get("address-1")).toBeNull();
  });

  it("reports failed addresses separately from missing identities", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({
        ok: true,
        json: async () => [],
      })
      .mockResolvedValueOnce({
        ok: false,
        status: 500,
      });
    vi.stubGlobal("fetch", fetchMock);
    const addresses = Array.from(
      { length: 201 },
      (_, index) => `address-${index}`,
    );

    const { identities, failedAddresses } = await queryIdentityMapWithFailures(
      "polkadot",
      addresses,
    );

    expect(identities.get("address-0")).toBeNull();
    expect(failedAddresses.has("address-0")).toBe(false);
    expect(identities.get("address-200")).toBeNull();
    expect(failedAddresses.has("address-200")).toBe(true);
  });
});
