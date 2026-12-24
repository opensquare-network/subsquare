// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import WindowSizeProvider from "next-common/context/windowSize";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { Binary } from "polkadot-api";
import {
  hub,
  relay,
  spend,
  spendLocal,
  forceBatch,
} from "next-common/hooks/preimages/fixtures/polkadot";
import { cacheMetadata } from "next-common/utils/papi/getCachedMetadata";
import usePreimagePapi from "next-common/hooks/usePreimagePapiNew";
import useOldPreimagePapi from "next-common/hooks/useOldPreimagePapiNew";
import { queryPreimages } from "./gql";
import * as scheduler from "./decodeInSlices";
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
vi.mock("next-common/utils/env/preimage", () => ({
  hasPreimagesGraphQL: () => true,
}));
vi.mock("react-redux", () => ({
  useSelector: (select) => select({ preImages: { trigger: 0 } }),
}));
vi.mock("next-common/components/listTitleBar", () => ({ default: () => null }));
vi.mock("../../searchBox", () => ({ default: () => null }));
vi.mock("../myDeposit", () => ({ default: () => null }));
vi.mock("./mobile", () => ({ default: () => null }));
vi.mock("./desktop", () => ({
  default: ({ data, loading }) => {
    rows = { data, loading };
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
  vi.restoreAllMocks();
  vi.resetAllMocks();
  vi.unstubAllGlobals();
});

async function list(items) {
  const query = Promise.withResolvers();
  const decoded = Promise.withResolvers();
  const { decodeInSlices } = scheduler;
  vi.spyOn(scheduler, "decodeInSlices").mockImplementationOnce((...args) => {
    const result = decodeInSlices(...args);
    decoded.resolve(result);
    return result;
  });
  queryPreimages.mockReturnValueOnce(query.promise);
  await act(async () => {
    root.render(
      <WindowSizeProvider>
        <PreImagesList />
      </WindowSizeProvider>,
    );
  });
  expect(queryPreimages).toHaveBeenCalledExactlyOnceWith();
  expect(rows.loading).toBe(true);
  await act(async () => {
    query.resolve(items);
    await decoded.promise;
  });
  expect(rows.loading).toBe(false);
  expect(rows.data.map(({ hash }) => hash)).toEqual(
    items.map(({ hash }) => hash),
  );
  return rows.data;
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
  const pending = Promise.withResolvers();
  const preimage = vi.fn(() => pending.promise);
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
    at: "best",
    signal: expect.any(AbortSignal),
  });
  const { signal } = status.mock.calls[0][1];
  expect(signal.aborted).toBe(false);
  expect(preimage).toHaveBeenCalledExactlyOnceWith(
    [sample.hash, bytes.length],
    {
      at: "best",
      signal,
    },
  );
  expect(preimage.mock.calls[0][1].signal).toBe(signal);
  expect(account.slice(1)).toEqual([false, false, null]);
  await act(async () => {
    pending.resolve(bytes);
    await vi.dynamicImportSettled();
  });
  expect(account.slice(1)).toEqual([true, true, null]);
  return account[0];
}

it.each([spend, spendLocal])(
  "decodes $method with relay metadata in both the list and the account",
  async (sample) => {
    const [row] = await list([sample]);
    expect(loadRelay).toHaveBeenCalledOnce();
    expect(row.proposal.method).toBe(sample.method);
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

it("keeps the same hub batch in both views without relay metadata", async () => {
  const [row] = await list([forceBatch]);
  const result = await loadAccount(forceBatch, "RequestStatusFor");
  expect(loadRelay).not.toHaveBeenCalled();
  expect(result.proposal).toEqual(row.proposal);
  expect(result.proposal.method).toBe("forceBatch");
  expect(client._request).not.toHaveBeenCalled();
});

it("does not start relay reads for a list of notes or missing bytes", async () => {
  const [note, wrapped, missing] = await list([
    { hash: "note", hex: "0x68656c6c6f" },
    { hash: "wrapped", hex: "0x1468656c6c6f" },
    { hash: "missing" },
  ]);
  expect(note.textPreimage).toBe("hello");
  expect(wrapped.textPreimage).toBe("hello");
  expect(missing.proposalWarning).toBe("No preimage bytes found");
  expect(loadRelay).not.toHaveBeenCalled();
});

it("limits a failed relay lookup to one attempt per list", async () => {
  loadRelay.mockResolvedValue(null);
  const result = await list([spend, spendLocal, forceBatch]);
  expect(loadRelay).toHaveBeenCalledOnce();
  for (const row of result.slice(0, 2)) {
    expect(row.proposal).toBeFalsy();
    expect(row.proposalError).toMatch(/Unable to decode/);
  }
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
