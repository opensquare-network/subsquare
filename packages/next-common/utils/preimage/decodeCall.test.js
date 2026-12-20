import { expect, it, vi } from "vitest";
import { Binary } from "polkadot-api";
import {
  hub,
  relay,
  spendLocal,
  forceBatch,
} from "next-common/hooks/preimages/fixtures/polkadot";
import { decodePreimageCall } from "./decodeCall.mjs";

it("does not request a second runtime when the first decodes the whole call", async () => {
  const other = vi.fn();
  const bytes = Binary.fromHex(forceBatch.hex);
  const result = await decodePreimageCall(bytes, [() => hub, other]);
  expect(result.callData).toEqual(bytes);
  expect(result.proposal.method).toBe("forceBatch");
  expect(other).not.toHaveBeenCalled();
});

it("tries the next runtime for a missing entry, read failure or incompatible call", async () => {
  const bytes = Binary.fromHex(spendLocal.hex);
  const sources = [
    () => null,
    () => Promise.reject(Error("offline")),
    () => hub,
    () => relay,
  ];
  const { proposal } = await decodePreimageCall(bytes, sources);
  expect(proposal.method).toBe("spendLocal");
});

it.each(["resolve", "reject"])(
  "stops before fallback after a cancelled metadata %s",
  async (outcome) => {
    const controller = new AbortController();
    const pending = Promise.withResolvers();
    const fallback = vi.fn();
    const result = decodePreimageCall(
      Binary.fromHex(spendLocal.hex),
      [() => pending.promise, fallback],
      controller.signal,
    );
    controller.abort();
    if (outcome === "resolve") pending.resolve(hub);
    else pending.reject(Error("late failure"));
    await expect(result).rejects.toMatchObject({ name: "AbortError" });
    expect(fallback).not.toHaveBeenCalled();
  },
);
