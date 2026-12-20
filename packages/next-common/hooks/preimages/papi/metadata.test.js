import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { Binary } from "polkadot-api";
import * as decoder from "next-common/utils/callDecoder/decoder.mjs";
import { cacheMetadata } from "next-common/utils/papi/getCachedMetadata";
import { hub, relay, spend, forceBatch } from "../fixtures/polkadot";
import { loadBlockMetadata } from "./metadata";
import { decodePreimageWithPapi } from "./decodePreimage";
import { decodeReferendumCall } from "./decodeReferendumCall";

let getBlockMetadata, getMetadata;
beforeEach(() => {
  getBlockMetadata = vi.spyOn(decoder, "getBlockMetadata");
  getMetadata = vi.spyOn(decoder, "getMetadata");
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

it("shares a block read until the last consumer leaves and isolates clients and blocks", async () => {
  const client = {};
  const pending = Promise.withResolvers();
  const first = new AbortController();
  getBlockMetadata.mockImplementation(async (c, hash) =>
    c === client && hash === "a" ? pending.promise : hub,
  );
  const cancelled = loadBlockMetadata(client, "a", first.signal);
  const active = loadBlockMetadata(client, "a");
  expect(await loadBlockMetadata(client, "b")).toBe(hub);
  expect(await loadBlockMetadata({}, "a")).toBe(hub);
  first.abort();
  pending.resolve(relay);
  await expect(cancelled).rejects.toMatchObject({ name: "AbortError" });
  expect(await active).toBe(relay);
  expect(await loadBlockMetadata(client, "a")).toBe(relay);
  expect(getBlockMetadata).toHaveBeenCalledTimes(3);
  expect(await loadBlockMetadata(client, "b")).toBe(hub);
  expect(getBlockMetadata).toHaveBeenCalledTimes(4);
});

it("evicts a stalled block read and allows a fresh request", async () => {
  vi.useFakeTimers();
  getBlockMetadata
    .mockReturnValueOnce(new Promise(() => {}))
    .mockResolvedValueOnce(hub);
  const client = {};
  const result = expect(loadBlockMetadata(client, "a")).rejects.toThrow(
    /timed out/,
  );
  await vi.dynamicImportSettled();
  await vi.advanceTimersByTimeAsync(20000);
  await result;
  expect(getBlockMetadata.mock.calls[0][2].aborted).toBe(true);
  expect(await loadBlockMetadata(client, "a")).toBe(hub);
  expect(getBlockMetadata).toHaveBeenCalledTimes(2);
  expect(vi.getTimerCount()).toBe(0);
});

it("pins single reads to the requested block without overwriting the latest metadata", async () => {
  const client = {};
  cacheMetadata(client, hub);
  const loadRelayMetadata = vi.fn();
  getBlockMetadata.mockResolvedValue(relay);
  const options = { client, loadRelayMetadata };
  const old = await decodePreimageWithPapi({}, Binary.fromHex(spend.hex), {
    ...options,
    blockHash: "old",
  });
  const now = await decodePreimageWithPapi(
    {},
    Binary.fromHex(forceBatch.hex),
    options,
  );
  expect(old.proposal.method).toBe("spend");
  expect(now.proposal.method).toBe("forceBatch");
  expect(getBlockMetadata).toHaveBeenCalledWith(
    client,
    "old",
    expect.any(AbortSignal),
  );
  expect(getMetadata).not.toHaveBeenCalled();
  expect(loadRelayMetadata).not.toHaveBeenCalled();
});

it("does not substitute a newer hub call for an incompatible block on a migrated chain", async () => {
  const client = {};
  cacheMetadata(client, hub);
  getBlockMetadata.mockResolvedValue(relay);
  const options = {
    client,
    blockHash: "old",
    signal: new AbortController().signal,
    loadRelayMetadata: vi.fn(async () => null),
  };
  const bytes = Binary.fromHex(forceBatch.hex);
  await expect(decodePreimageWithPapi({}, bytes, options)).rejects.toThrow(
    /Unable to decode/,
  );
  await expect(decodeReferendumCall(bytes, options)).rejects.toThrow(
    /Unable to decode/,
  );
  expect(options.loadRelayMetadata).toHaveBeenCalledOnce();
  expect(getMetadata).not.toHaveBeenCalled();
});

it("does not use a fallback after cancellation during relay loading", async () => {
  const client = {};
  cacheMetadata(client, hub);
  const controller = new AbortController();
  const loadRelayMetadata = vi.fn(async () => {
    controller.abort();
    return relay;
  });
  const read = decodePreimageWithPapi({}, Binary.fromHex(spend.hex), {
    client,
    loadRelayMetadata,
    signal: controller.signal,
  });
  await expect(read).rejects.toMatchObject({ name: "AbortError" });
  expect(loadRelayMetadata).toHaveBeenCalledOnce();
});
