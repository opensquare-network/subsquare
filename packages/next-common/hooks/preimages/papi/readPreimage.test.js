import { expect, it, vi } from "vitest";
import { Binary } from "polkadot-api";
import { cacheMetadata } from "next-common/utils/papi/getCachedMetadata";
import {
  hub,
  relay,
  spend,
  spendLocal,
  forceBatch,
} from "../fixtures/polkadot";
import { readPreimage } from "./readPreimage";

function setup(sample, len = Binary.fromHex(sample.hex).length) {
  const client = { _request: vi.fn() };
  cacheMetadata(client, hub);
  const status = vi.fn(async () => ({ type: "Unrequested", value: { len } }));
  const preimage = vi.fn(async () => Binary.fromHex(sample.hex));
  const Preimage = {
    RequestStatusFor: { getValue: status },
    PreimageFor: { getValue: preimage },
  };
  function read(options) {
    return readPreimage({
      proposalHash: sample.hash,
      papi: { query: { Preimage } },
      client,
      storage: "RequestStatusFor",
      ...options,
    });
  }
  return { client, status, preimage, read };
}

it.each([spend, spendLocal])(
  "needs relay metadata to read $method after a hub-only decode fails",
  async (sample) => {
    const { client, read } = setup(sample);
    expect((await read()).proposalError).toMatch(/Unable to decode/);
    const loadRelayMetadata = vi.fn(async () => relay);
    const result = await read({ loadRelayMetadata });
    expect(result.proposal.method).toBe(sample.method);
    expect(result.proposalError).toBeNull();
    expect(loadRelayMetadata).toHaveBeenCalledOnce();
    expect(client._request).not.toHaveBeenCalled();
  },
);

it("requests the stored length and retains the decoded account proposal on mismatch", async () => {
  const { status, preimage, read } = setup(forceBatch, 805);
  const result = await read();
  expect(status).toHaveBeenCalledExactlyOnceWith(forceBatch.hash, {
    at: "best",
  });
  expect(preimage).toHaveBeenCalledExactlyOnceWith([forceBatch.hash, 805], {
    at: "best",
  });
  expect(result.proposalWarning).toContain("804 bytes vs 805 bytes");
  expect(result.proposal.method).toBe("forceBatch");
});

it("stops before requesting bytes when cancelled during status lookup", async () => {
  const { status, preimage, read } = setup(forceBatch);
  const controller = new AbortController();
  const { signal } = controller;
  const pending = Promise.withResolvers();
  status.mockReturnValueOnce(pending.promise);
  const result = read({ signal });
  expect(status).toHaveBeenCalledExactlyOnceWith(forceBatch.hash, {
    at: "best",
    signal,
  });
  expect(status.mock.calls[0][1].signal).toBe(signal);
  controller.abort();
  pending.resolve({ type: "Unrequested", value: { len: 804 } });
  await expect(result).rejects.toMatchObject({ name: "AbortError" });
  expect(preimage).not.toHaveBeenCalled();
});

it("does not try another storage key or metadata after cancellation during the byte read", async () => {
  const { status, preimage, read } = setup(spendLocal);
  const controller = new AbortController();
  const { signal } = controller;
  const loadRelayMetadata = vi.fn(async () => relay);
  const started = Promise.withResolvers();
  const pending = Promise.withResolvers();
  preimage.mockImplementationOnce(() => {
    started.resolve();
    return pending.promise;
  });
  const result = read({ signal, loadRelayMetadata });
  await started.promise;
  expect(status.mock.calls[0][1].signal).toBe(signal);
  expect(preimage.mock.calls[0][1].signal).toBe(signal);
  controller.abort();
  pending.resolve(Binary.fromHex(spendLocal.hex));
  await expect(result).rejects.toMatchObject({ name: "AbortError" });
  expect(preimage).toHaveBeenCalledExactlyOnceWith([spendLocal.hash, 43], {
    at: "best",
    signal,
  });
  expect(loadRelayMetadata).not.toHaveBeenCalled();
});
