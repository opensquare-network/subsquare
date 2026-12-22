import { afterEach, beforeEach, expect, it, vi } from "vitest";
import localForage from "localforage";
import getMetadata from "./metadata";

vi.mock("localforage", () => ({
  default: { config: vi.fn(), getItem: vi.fn(), setItem: vi.fn() },
}));

const id = "0xabc-42";
const versionQueries = [
  ["chain_getBlockHash", [0]],
  ["state_getRuntimeVersion", []],
];
const metadataQuery = ["state_getMetadata", []];
const cacheError = new Error("Storage unavailable");
let provider, legacy;

beforeEach(() => {
  provider = {
    isReady: Promise.resolve(),
    send: vi.fn(async (method) => {
      if (method === "chain_getBlockHash") return "0xabc";
      if (method === "state_getRuntimeVersion") return { specVersion: 42 };
      if (method === "state_getMetadata") return "0x1234";
      throw new Error(`Unexpected RPC ${method}`);
    }),
  };
  legacy = { getItem: vi.fn(() => null), removeItem: vi.fn() };
  vi.stubGlobal("window", globalThis);
  vi.stubGlobal("localStorage", legacy);
  localForage.getItem.mockResolvedValue(null);
  localForage.setItem.mockResolvedValue();
});

afterEach(() => {
  vi.resetAllMocks();
  vi.unstubAllGlobals();
});

it("uses the versioned cache without reading legacy storage or fetching metadata", async () => {
  localForage.getItem.mockResolvedValue("0xcafe");
  expect(await getMetadata(provider)).toEqual({ id, metadata: "0xcafe" });
  expect(localForage.getItem).toHaveBeenCalledExactlyOnceWith(id);
  expect(legacy.getItem).not.toHaveBeenCalled();
  expect(provider.send.mock.calls).toEqual(versionQueries);
  expect(localForage.setItem).not.toHaveBeenCalled();
});

it.each(["miss", "rejection", "throw"])(
  "fetches and caches metadata once after a cache %s",
  async (failure) => {
    if (failure === "rejection")
      localForage.getItem.mockRejectedValue(cacheError);
    if (failure === "throw") {
      localForage.getItem.mockImplementation(() => {
        throw cacheError;
      });
    }
    expect(await getMetadata(provider)).toEqual({ id, metadata: "0x1234" });
    expect(legacy.getItem).toHaveBeenCalledExactlyOnceWith(id);
    expect(provider.send.mock.calls).toEqual([
      ...versionQueries,
      metadataQuery,
    ]);
    expect(localForage.setItem).toHaveBeenCalledExactlyOnceWith(id, "0x1234");
  },
);

it.each(["success", "write failure", "read and write failures"])(
  "keeps legacy metadata without another RPC on migration %s",
  async (outcome) => {
    legacy.getItem.mockReturnValue("0x5678");
    if (outcome === "read and write failures") {
      localForage.getItem.mockRejectedValue(cacheError);
    }
    if (outcome !== "success")
      localForage.setItem.mockRejectedValue(cacheError);

    expect(await getMetadata(provider)).toEqual({ id, metadata: "0x5678" });
    expect(legacy.getItem).toHaveBeenCalledExactlyOnceWith(id);
    expect(legacy.removeItem).not.toHaveBeenCalled();
    expect(localForage.setItem).toHaveBeenCalledExactlyOnceWith(id, "0x5678");
    expect(provider.send.mock.calls).toEqual(versionQueries);
  },
);

it("returns the RPC result when neither cache is usable", async () => {
  localForage.getItem.mockRejectedValue(cacheError);
  legacy.getItem.mockImplementation(() => {
    throw cacheError;
  });
  localForage.setItem.mockImplementation(() => {
    throw cacheError;
  });
  expect(await getMetadata(provider)).toEqual({ id, metadata: "0x1234" });
  expect(provider.send.mock.calls).toEqual([...versionQueries, metadataQuery]);
});

it("propagates provider readiness errors before querying the node", async () => {
  const error = new Error("Disconnected");
  provider.isReady = Promise.reject(error);
  await expect(getMetadata(provider)).rejects.toBe(error);
  expect(provider.send).not.toHaveBeenCalled();
  expect(localForage.getItem).not.toHaveBeenCalled();
});

it.each(["chain_getBlockHash", "state_getRuntimeVersion", "state_getMetadata"])(
  "propagates %s errors to the connection owner even when storage fails",
  async (failedMethod) => {
    const error = new Error("RPC failed");
    localForage.getItem.mockRejectedValue(cacheError);
    const send = provider.send.getMockImplementation();
    provider.send.mockImplementation(async (method) => {
      if (method === failedMethod) throw error;
      return send(method);
    });
    await expect(getMetadata(provider)).rejects.toBe(error);
    expect(localForage.setItem).not.toHaveBeenCalled();
  },
);
