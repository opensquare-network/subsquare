// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { Binary } from "polkadot-api";
import { blake2AsHex } from "@polkadot/util-crypto";
import {
  hub,
  relay,
  spend,
  spendLocal,
  forceBatch,
} from "next-common/hooks/preimages/fixtures/polkadot";
import { cacheMetadata } from "next-common/utils/papi/getCachedMetadata";
import { readPreimage } from "next-common/hooks/preimages/papi/readPreimage";
import usePreimagePapi from "next-common/hooks/usePreimagePapiNew";
import useOldPreimagePapi from "next-common/hooks/useOldPreimagePapiNew";
import { queryPreimages } from "./gql";
import PreImagesList from "./index";

vi.mock("./gql", () => ({ queryPreimages: vi.fn() }));
vi.mock("next-common/context/api/rpcFailover", () => ({
  RpcFailoverContext: React.createContext(null),
}));
vi.mock("next-common/context/api", () => ({ useContextApi: () => null }));
vi.mock("next-common/context/papi", () => ({
  useContextPapi: () => ({ client, api }),
}));
vi.mock("next-common/context/chain", () => ({
  useChainSettings: () => ({ enablePapi: true }),
}));
vi.mock("next-common/hooks/preimages/useRelayChainMetadata", () => ({
  default: (enabled) => (enabled ? loadRelay : null),
}));
vi.mock("next-common/utils/hooks/useRealAddress", () => ({
  default: () => null,
}));
vi.mock("next-common/utils", () => ({ isSameAddress: vi.fn() }));
vi.mock("next-common/components/proposal/preImage", () => ({}));
vi.mock("next-common/store/reducers/preImagesSlice", () => ({
  preImagesTriggerSelector: vi.fn(),
}));
vi.mock("react-redux", () => ({ useSelector: () => 0 }));
vi.mock("next-common/components/listTitleBar", () => ({ default: () => null }));
vi.mock("../../searchBox", () => ({ default: () => null }));
vi.mock("../myDeposit", () => ({ default: () => null }));
vi.mock("./mobile", () => ({ default: () => null }));
vi.mock("./desktop", () => ({
  default: ({ data }) => {
    rows = data;
    return null;
  },
}));

let root, rows, client, api, loadRelay, account;
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  root = createRoot(document.createElement("div"));
  client = { _request: vi.fn() };
  cacheMetadata(client, hub);
  loadRelay = vi.fn(async () => relay);
  account = null;
  api = null;
  rows = null;
});
afterEach(() => {
  act(() => root.unmount());
  vi.resetAllMocks();
  vi.unstubAllGlobals();
});

async function list(items) {
  queryPreimages.mockResolvedValue(items);
  await act(async () => {
    root.render(<PreImagesList />);
  });
  await vi.waitFor(async () => {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 5));
    });
    expect(rows).toHaveLength(items.length);
  });
  return rows;
}

function read(sample, { signal, len } = {}) {
  const bytes = Binary.fromHex(sample.hex);
  const Preimage = {
    RequestStatusFor: {
      getValue: vi.fn(async () => ({
        type: "Unrequested",
        value: { len: len ?? bytes.length },
      })),
    },
    PreimageFor: { getValue: vi.fn(async () => bytes) },
  };
  return readPreimage({
    proposalHash: sample.hash,
    papi: { query: { Preimage } },
    client,
    storage: "RequestStatusFor",
    signal,
  });
}

function AccountProbe({ hash, storage }) {
  const useRead =
    storage === "StatusFor" ? useOldPreimagePapi : usePreimagePapi;
  account = useRead(hash);
  return null;
}

async function loadAccount(sample, storage) {
  const bytes = Binary.fromHex(sample.hex);
  const status = vi.fn(async () => ({
    type: "Unrequested",
    value: { len: bytes.length },
  }));
  const preimage = vi.fn(async () => bytes);
  api = {
    query: {
      Preimage: {
        [storage]: { getValue: status },
        PreimageFor: { getValue: preimage },
      },
    },
  };
  await act(async () =>
    root.render(<AccountProbe hash={sample.hash} storage={storage} />),
  );
  expect(status).toHaveBeenCalledExactlyOnceWith(sample.hash, {
    signal: expect.any(AbortSignal),
  });
  const { signal } = status.mock.calls[0][1];
  expect(signal.aborted).toBe(false);
  expect(preimage).toHaveBeenCalledExactlyOnceWith([sample.hash, bytes.length], {
    signal,
  });
  expect(preimage.mock.calls[0][1].signal).toBe(signal);
  expect(account.slice(1)).toEqual([true, true, null]);
  return account[0];
}

it.each([spend, spendLocal, forceBatch])(
  "matches the on-chain hash of $method",
  ({ hash, hex }) => {
    expect(blake2AsHex(Binary.fromHex(hex))).toBe(hash);
  },
);

it.each([spend, spendLocal])(
  "the list decodes $method with relay metadata while a hub-only read cannot",
  async (sample) => {
    const [row] = await list([sample]);
    expect(row.proposal).toMatchObject({
      section: "treasury",
      method: sample.method,
    });
    expect(row.proposal.children.find((c) => c.name === "amount").value).toBe(
      sample.amount,
    );
    expect((await read(sample)).proposalError).toMatch(/Unable to decode/);
    const result = await loadAccount(
      sample,
      sample === spend ? "RequestStatusFor" : "StatusFor",
    );
    expect(result.proposal).toEqual(row.proposal);
    expect(result.proposalError).toBeNull();
    expect(loadRelay).toHaveBeenCalledTimes(2);
    expect(client._request).not.toHaveBeenCalled();
  },
);

it("keeps the same 200 calls and arguments for a hub batch in both views", async () => {
  const [row] = await list([forceBatch]);
  const result = await loadAccount(forceBatch, "RequestStatusFor");
  expect(loadRelay).not.toHaveBeenCalled();
  expect(result.proposal).toEqual(row.proposal);
  expect(result.proposal).toMatchObject({
    section: "utility",
    method: "forceBatch",
  });
  const calls = result.proposal.children[0].children;
  expect(calls).toHaveLength(200);
  expect(calls.map((call) => call.children[0].value)).toEqual(
    Array.from({ length: 200 }, (_, i) => 4871 + i),
  );
  expect(client._request).not.toHaveBeenCalled();
});

it("distinguishes missing bytes, notes, malformed calls and length warnings", async () => {
  const [empty, text, bad, mismatch] = await list([
    { hash: "empty" },
    { hash: "note", hex: "0x68656c6c6f" },
    { hash: "invalid", hex: "0xffff" },
    { ...spendLocal, unrequested: { len: 44 } },
  ]);
  expect(empty.proposalWarning).toBe("No preimage bytes found");
  expect(text.textPreimage).toBe("hello");
  expect(bad.proposalError).toMatch(/Unable to decode/);
  expect(mismatch.proposalWarning).toContain("43 bytes vs 44 bytes");
  expect(mismatch.proposal).toBeNull();
  const result = await read(forceBatch, { len: 805 });
  expect(result.proposalWarning).toContain("804 bytes vs 805 bytes");
  expect(result.proposal.method).toBe("forceBatch");
});

it("stops a cancelled read before decoding", async () => {
  const controller = new AbortController();
  const pending = read(forceBatch, { signal: controller.signal });
  controller.abort();
  await expect(pending).rejects.toMatchObject({ name: "AbortError" });
});

it("does not start relay reads for a list of notes or missing bytes", async () => {
  const [note, wrapped] = await list([
    { hash: "note", hex: "0x68656c6c6f" },
    { hash: "wrapped", hex: "0x1468656c6c6f" },
    { hash: "missing" },
  ]);
  expect(note.textPreimage).toBe("hello");
  expect(wrapped.textPreimage).toBe("hello");
  expect(loadRelay).not.toHaveBeenCalled();
});

it("limits a failed relay lookup to one attempt per list", async () => {
  loadRelay.mockResolvedValue(null);
  const result = await list([spend, spendLocal, forceBatch]);
  expect(loadRelay).toHaveBeenCalledOnce();
  expect(result[0].proposal).toBeFalsy();
  expect(result[1].proposal).toBeFalsy();
  expect(result[2].proposal.method).toBe("forceBatch");
});

it("uses one relay lookup for multiple incompatible calls in a list", async () => {
  const result = await list([spend, spendLocal, forceBatch]);
  expect(result.map((row) => row.proposal.method)).toEqual([
    "spend",
    "spendLocal",
    "forceBatch",
  ]);
  expect(loadRelay).toHaveBeenCalledOnce();
  expect(client._request).not.toHaveBeenCalled();
});
