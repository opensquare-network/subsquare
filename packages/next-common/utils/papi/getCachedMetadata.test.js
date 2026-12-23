import { afterEach, expect, it, vi } from "vitest";
import { RPC_CONNECT_TIMEOUT } from "next-common/services/chain/rpcTimeout";
import { metadata } from "@polkadot-api/substrate-bindings";
import { cacheMetadata, getCachedMetadata } from "./getCachedMetadata";

vi.mock("@polkadot-api/substrate-bindings", () => ({
  metadata: { dec: vi.fn((raw) => raw) },
  unifyMetadata: (value) => value,
}));
vi.mock("@polkadot-api/metadata-builders", () => ({}));

afterEach(() => {
  vi.useRealTimers();
  vi.clearAllMocks();
});

it("bounds a shared cache miss, retries and skips decoding the late response", async () => {
  vi.useFakeTimers();
  const slow = Promise.withResolvers();
  const client = {
    _request: vi
      .fn()
      .mockReturnValueOnce(slow.promise)
      .mockResolvedValue("new"),
  };
  const failed = vi.fn();
  const first = getCachedMetadata(client).catch(failed);
  const second = getCachedMetadata(client).catch(failed);
  await vi.dynamicImportSettled();
  expect(client._request).toHaveBeenCalledOnce();
  await vi.advanceTimersByTimeAsync(RPC_CONNECT_TIMEOUT - 1);
  expect(failed).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(1);
  expect(failed).toHaveBeenCalledTimes(2);
  await Promise.all([first, second]);
  expect(failed.mock.calls[0][0].message).toMatch(/timed out/);
  expect(client._request.mock.calls[0][2].aborted).toBe(true);
  expect(await getCachedMetadata(client)).toBe("new");
  slow.resolve("stale");
  expect(await getCachedMetadata(client)).toBe("new");
  expect(metadata.dec).toHaveBeenCalledExactlyOnceWith("new");
  expect(client._request).toHaveBeenCalledTimes(2);
  expect(vi.getTimerCount()).toBe(0);
});

it("only aborts an outstanding RPC when its last reader cancels", async () => {
  const slow = Promise.withResolvers();
  const client = {
    _request: vi
      .fn()
      .mockReturnValueOnce(slow.promise)
      .mockResolvedValue("fresh"),
  };
  const first = new AbortController();
  const second = new AbortController();
  const reads = Promise.allSettled([
    getCachedMetadata(client, first.signal),
    getCachedMetadata(client, second.signal),
  ]);
  await vi.dynamicImportSettled();
  expect(client._request).toHaveBeenCalledOnce();
  const signal = client._request.mock.calls[0][2];
  first.abort();
  expect(signal?.aborted).toBe(false);
  second.abort();
  await vi.waitFor(() => expect(signal.aborted).toBe(true));
  for (const result of await reads) {
    expect(result).toMatchObject({
      status: "rejected",
      reason: { name: "AbortError" },
    });
  }
  expect(await getCachedMetadata(client)).toBe("fresh");
  slow.reject(new Error("late failure"));
  expect(await getCachedMetadata(client)).toBe("fresh");
  expect(client._request).toHaveBeenCalledTimes(2);
});

it("releases a cancelled reader immediately while its sibling still waits", async () => {
  const slow = Promise.withResolvers();
  const client = { _request: vi.fn().mockReturnValueOnce(slow.promise) };
  const first = new AbortController();
  const cancelled = vi.fn();
  const read = getCachedMetadata(client, first.signal).catch(cancelled);
  const active = getCachedMetadata(client);
  await vi.dynamicImportSettled();
  first.abort();
  await vi.waitFor(() =>
    expect(cancelled).toHaveBeenCalledWith(first.signal.reason),
  );
  expect(client._request.mock.calls[0][2].aborted).toBe(false);
  slow.resolve("ready");
  await read;
  expect(await active).toBe("ready");
  expect(await getCachedMetadata(client)).toBe("ready");
  expect(client._request).toHaveBeenCalledOnce();
});

it("does not evict initialized metadata when an earlier cache miss fails", async () => {
  const pending = Promise.withResolvers();
  const client = { _request: vi.fn().mockReturnValueOnce(pending.promise) };
  const read = getCachedMetadata(client);
  await vi.dynamicImportSettled();
  cacheMetadata(client, "ready");
  pending.reject(new Error("offline"));
  await expect(read).rejects.toThrow("offline");
  expect(await getCachedMetadata(client)).toBe("ready");
  expect(client._request).toHaveBeenCalledOnce();
});
