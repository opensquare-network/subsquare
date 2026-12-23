// @vitest-environment jsdom
import React, { useContext } from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import PapiContext from "next-common/context/papi";
import { getPapi } from "next-common/services/chain/papi";
import {
  getBlockMetadata,
  getMetadata,
  decodeCallTree,
} from "next-common/utils/callDecoder/decoder.mjs";
import getCallByPreimageHash from "next-common/services/preimages/call";
import { usePapiCallTree } from "next-common/context/call/papiCallTree";
import { RawCallContext } from "next-common/context/call/raw";
import PapiReferendumCallTab from "./papiReferendumCallTab";
import {
  forceBatch,
  hub,
  relay,
  spend,
  spendLocal,
} from "next-common/hooks/preimages/fixtures/polkadot";

const loadRelay = vi.fn();
vi.mock("next-common/hooks/preimages/useRelayChainMetadata", () => ({
  default: (enabled) => (enabled ? loadRelay : null),
}));

let root, parent, post, rawApi, migrated, tree, raw;
function Probe() {
  tree = usePapiCallTree();
  raw = useContext(RawCallContext);
  return null;
}
vi.mock("next-common/lib/dynamic/clientOnly", () => ({ default: () => Probe }));
vi.mock("next-common/context/post", () => ({ useOnchainData: () => post }));
vi.mock("next-common/context/migration/conditionalApi", () => ({
  MigrationConditionalApiProvider: ({ children }) => children,
  useConditionalContextApi: () => rawApi,
}));
vi.mock("next-common/services/preimages/call", () => ({ default: vi.fn() }));
vi.mock("next-common/utils/consts/isAssetHubMigrated", () => ({
  isAssetHubMigrated: () => migrated,
}));
const settings = {
  relayChainEndpoints: [{ url: "relay" }],
  endpoints: [{ url: "hub" }],
  assethubMigration: { timestamp: 100 },
};
vi.mock("next-common/context/chain", () => ({
  useChain: () => "polkadot",
  useChainSettings: () => settings,
}));
vi.mock("next-common/utils/chain", () => ({
  isKusamaChain: () => false,
  getRelayChain: () => "polkadot",
}));
vi.mock("next/router", () => ({
  useRouter: () => ({ pathname: "/referenda/[id]" }),
}));
vi.mock("react-redux", () => ({ useSelector: () => "global" }));
vi.mock("next-common/store/reducers/nodeSlice", () => ({
  currentNodeSelector: vi.fn(),
}));
vi.mock("next-common/services/chain/papi", () => ({
  getPapi: vi.fn(),
  getPapiPallets: async () => [],
}));
vi.mock("next-common/utils/callDecoder/decoder.mjs", () => ({
  getBlockMetadata: vi.fn(),
  getMetadata: vi.fn(),
  decodeCallTree: vi.fn(),
  decodeCallTreeWithInfo: (bytes, metadata) => ({
    proposal: decodeCallTree(bytes, metadata),
    callData: bytes,
  }),
}));

function connection(name) {
  const Preimage = {
    StatusFor: { getValue: vi.fn(async () => undefined) },
    RequestStatusFor: {
      getValue: vi.fn(async () => ({ value: { maybe_len: 1 } })),
    },
    PreimageFor: { getValue: vi.fn(async ([hash]) => hash) },
  };
  return { client: { name, destroy: vi.fn() }, api: { query: { Preimage } } };
}
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  root = createRoot(document.createElement("div"));
  migrated = false;
  parent = connection("global");
  rawApi = { registry: { createType: (_, hex) => hex } };
  getPapi.mockImplementation((name) =>
    name === "global" ? parent : connection(name),
  );
  getBlockMetadata.mockImplementation(
    async (client, hash) => client.name + hash,
  );
  getMetadata.mockResolvedValue("latest");
  decodeCallTree.mockImplementation((bytes, metadata) => ({ bytes, metadata }));
  getCallByPreimageHash.mockImplementation(async (_, hash) => hash);
});
afterEach(() => {
  act(() => root.unmount());
  vi.restoreAllMocks();
  vi.resetAllMocks();
  vi.unstubAllGlobals();
});
async function show(blockHash, proposalHash = "A", hex, blockTime = 100) {
  const indexer = { blockHash, blockTime };
  post = {
    proposalHash,
    inlineCall: hex ? { hex } : null,
    proposal: { indexer },
    indexer: { blockHash: "other" },
  };
  await act(async () =>
    root.render(
      <PapiContext.Provider value={parent}>
        <PapiReferendumCallTab indexer={indexer} />
      </PapiContext.Provider>,
    ),
  );
}

it.each([spend, spendLocal, forceBatch])(
  "decodes $method using the proposal block's runtime",
  async (sample) => {
    const decoder = await vi.importActual(
      "next-common/utils/callDecoder/decoder.mjs",
    );
    decodeCallTree.mockImplementation(decoder.decodeCallTree);
    getBlockMetadata.mockResolvedValue(sample === forceBatch ? hub : relay);
    await show("proposal-block", sample.hash, sample.hex);
    expect(tree.callTreeData.method).toBe(sample.method);
    if (sample.amount) {
      expect(
        tree.callTreeData.children.find(({ name }) => name === "amount").value,
      ).toBe(sample.amount);
    }
    expect(getBlockMetadata).toHaveBeenCalledWith(
      parent.client,
      "proposal-block",
      expect.any(AbortSignal),
    );
    expect(getMetadata).not.toHaveBeenCalled();
    expect(
      parent.api.query.Preimage.PreimageFor.getValue,
    ).not.toHaveBeenCalled();
  },
);

it("borrows the global client and pins preimage and metadata reads to the proposal block", async () => {
  await show("one");
  expect(getPapi).not.toHaveBeenCalled();
  const { StatusFor, RequestStatusFor, PreimageFor } =
    parent.api.query.Preimage;
  for (const q of [StatusFor, RequestStatusFor])
    expect(q.getValue).toHaveBeenCalledWith("A", { at: "one" });
  expect(PreimageFor.getValue).toHaveBeenCalledWith(["A", 1], { at: "one" });
  expect(tree.callTreeData).toEqual({ bytes: "A", metadata: "globalone" });
  await act(async () => root.render(null));
  expect(parent.client.destroy).not.toHaveBeenCalled();
});

it("keeps relay and hub clients separate and ignores late metadata after migration", async () => {
  migrated = true;
  const late = Promise.withResolvers();
  getBlockMetadata.mockReturnValueOnce(late.promise);
  await show("old", "A", "0x01", 99);
  await show("new", "A", "0x02", 100);
  await act(async () => late.resolve("old metadata"));
  expect(tree.callTreeData.metadata).toBe("hubnew");
  expect(getPapi.mock.calls.map(([name]) => name)).toEqual(["relay", "hub"]);
  expect(getPapi.mock.results[0].value.client.destroy).toHaveBeenCalledOnce();
  expect(decodeCallTree).toHaveBeenCalledOnce();
});

it("reuses the block metadata but decodes new inline bytes in the same block", async () => {
  await show("one", "A", "0x01");
  await show("one", "A", "0x02");
  expect(getBlockMetadata).toHaveBeenCalledOnce();
  expect(decodeCallTree).toHaveBeenCalledTimes(2);
  expect(Array.from(tree.callTreeData.bytes)).toEqual([2]);
  expect(tree.warning).toBeUndefined();
});

it("clears the previous tree while loading and after a failed inline decode", async () => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
  await show("one", "A", "0x01");
  const pending = Promise.withResolvers();
  getBlockMetadata.mockReturnValueOnce(pending.promise);
  await show("two", "A", "0x02");
  expect(tree).toEqual({ callTreeData: null, isLoading: true });
  decodeCallTree.mockImplementation(() => {
    throw Error("invalid call");
  });
  await act(async () => pending.resolve("two"));
  expect(tree).toEqual({ callTreeData: null, isLoading: false });
  expect(getMetadata).toHaveBeenCalledWith(
    parent.client,
    expect.any(AbortSignal),
  );
});

it("cancels a pending latest metadata fallback on unmount", async () => {
  const pending = Promise.withResolvers();
  getBlockMetadata.mockRejectedValueOnce(Error("pruned"));
  getMetadata.mockReturnValueOnce(pending.promise);
  await show("old", "A", "0x01");
  const signal = getMetadata.mock.lastCall[1];
  expect(signal?.aborted).toBe(false);
  await act(async () => root.render(null));
  expect(signal.aborted).toBe(true);
  await act(async () => pending.resolve("stale"));
  expect(decodeCallTree).not.toHaveBeenCalled();
  expect(parent.client.destroy).not.toHaveBeenCalled();
});

it("ignores old failures during A to B to A and does not retry metadata on a stale client", async () => {
  const old = Promise.withResolvers(),
    active = Promise.withResolvers();
  getBlockMetadata
    .mockReturnValueOnce(old.promise)
    .mockResolvedValueOnce("B")
    .mockReturnValueOnce(active.promise);
  await show("one", "A", "0x01");
  await show("two", "B", "0x02");
  await show("one", "A", "0x01");
  await act(async () => old.reject(Error("stale")));
  expect(tree).toEqual({ callTreeData: null, isLoading: true });
  expect(getMetadata).not.toHaveBeenCalled();
  await act(async () => active.resolve("fresh"));
  expect(tree.callTreeData.metadata).toBe("fresh");
});

it("stops a pending preimage read on client replacement and skips further work on unmount", async () => {
  const old = parent.api.query.Preimage;
  const status = Promise.withResolvers();
  old.StatusFor.getValue.mockReturnValueOnce(status.promise);
  await show("one");
  parent = connection("new");
  const bytes = Promise.withResolvers();
  parent.api.query.Preimage.PreimageFor.getValue.mockReturnValueOnce(
    bytes.promise,
  );
  await show("one");
  await act(async () => status.resolve(null));
  expect(old.PreimageFor.getValue).not.toHaveBeenCalled();
  await act(async () => root.render(null));
  await act(async () => bytes.resolve("bytes"));
  expect(getBlockMetadata).not.toHaveBeenCalled();
});

it("keeps metadata fallback for current calls and clears the tree on disconnect", async () => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  getBlockMetadata.mockRejectedValueOnce(Error("pruned"));
  await show("one");
  expect(tree.callTreeData).toEqual({ bytes: "A", metadata: "latest" });
  expect(tree.warning).toMatch(/could not be verified/);
  parent = { api: null, client: null };
  await show("one");
  expect(tree).toEqual({ callTreeData: null, isLoading: true });
});

it("labels a migrated relay interpretation and never requests hub metadata for a relay block", async () => {
  migrated = true;
  const decoder = await vi.importActual(
    "next-common/utils/callDecoder/decoder.mjs",
  );
  decodeCallTree.mockImplementation(decoder.decodeCallTree);
  getBlockMetadata.mockResolvedValueOnce(hub).mockResolvedValueOnce(relay);
  getMetadata.mockResolvedValue(hub);
  loadRelay.mockResolvedValue(relay);
  await show("new", spend.hash, spend.hex, 110);
  expect(tree.callTreeData.method).toBe("spend");
  expect(tree.warning).toMatch(/relay chain/);
  expect(getMetadata).not.toHaveBeenCalled();
  expect(loadRelay).toHaveBeenCalledOnce();
  await show("old", spend.hash, spend.hex, 90);
  expect(tree.callTreeData.method).toBe("spend");
  expect(tree.warning).toBeUndefined();
  expect(
    getBlockMetadata.mock.calls.map(([client, hash]) => [client.name, hash]),
  ).toEqual([
    ["hub", "new"],
    ["relay", "old"],
  ]);
  expect(loadRelay).toHaveBeenCalledOnce();
});

it("isolates raw calls with the same hash across historical APIs", async () => {
  const late = Promise.withResolvers();
  getCallByPreimageHash
    .mockReturnValueOnce(late.promise)
    .mockResolvedValueOnce("new");
  await show("one");
  expect(raw).toEqual({ call: null, isLoading: true });
  rawApi = {};
  await show("two");
  await act(async () => late.resolve("old"));
  expect(raw).toEqual({ call: "new", isLoading: false });
  rawApi = null;
  await show("two");
  expect(raw).toEqual({ call: null, isLoading: true });
});

it("ignores late preimages after switching proposals in the same block", async () => {
  const late = Promise.withResolvers();
  const { StatusFor, RequestStatusFor, PreimageFor } =
    parent.api.query.Preimage;
  PreimageFor.getValue.mockReturnValueOnce(late.promise);
  await show("one", "A");
  RequestStatusFor.getValue.mockRejectedValueOnce(Error("unsupported"));
  StatusFor.getValue.mockResolvedValueOnce({ value: { len: 2 } });
  await show("one", "B");
  await act(async () => late.resolve("old"));
  expect(PreimageFor.getValue).toHaveBeenLastCalledWith(["B", 2], {
    at: "one",
  });
  expect(tree.callTreeData).toEqual({ bytes: "B", metadata: "globalone" });
  expect(decodeCallTree).toHaveBeenCalledOnce();
  expect(raw).toEqual({ call: "B", isLoading: false });
});

it("ends loading without stale data when a preimage is unavailable", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  await show("one", "A", "0x01");
  expect(raw.call).toBe("0x01");
  const { RequestStatusFor, PreimageFor } = parent.api.query.Preimage;
  RequestStatusFor.getValue.mockResolvedValueOnce({
    value: { maybe_len: null },
  });
  getCallByPreimageHash.mockRejectedValueOnce(Error("missing"));
  await show("one", "B");
  expect(PreimageFor.getValue).not.toHaveBeenCalled();
  expect(tree).toEqual({ callTreeData: null, isLoading: false });
  expect(raw).toEqual({ call: null, isLoading: false });
});
