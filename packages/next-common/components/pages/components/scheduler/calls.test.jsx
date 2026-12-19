// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import polkadot from "@polkadot/types-support/metadata/v14/polkadot-hex";
import kusama from "@polkadot/types-support/metadata/v14/kusama-hex";
import useScheduledSpends from "next-common/hooks/useScheduledSpends";
import BlockPapi from "next-common/utils/papiUtils/blockPapi.mjs";
import CallColumnContent from "./callColumnContent";
import SchedulerTable from "./table";

let root, container, context, agendas, spends, getValue, showPrompt;
vi.mock("next-common/context/papi", () => ({ useContextPapi: () => context }));
vi.mock("./useUpcomingAgendas", () => ({ default: () => ({ agendas }) }));
vi.mock("./columns", () => ({ useColumnsDef: () => [] }));
vi.mock("./context", () => ({
  ExecutionTimeProvider: ({ children }) => children,
}));
vi.mock("./scheduledTreasurySpendPrompt", () => ({
  default: ({ agendas }) => showPrompt && <Prompt agendas={agendas} />,
}));
vi.mock("next-common/components/dataList", () => ({
  MapDataList: ({ data }) =>
    data.map(({ blockNumber, call }) => (
      <CallColumnContent key={blockNumber} call={call} />
    )),
}));
vi.mock("next-common/components/styled/containers/secondaryCard", () => ({
  SecondaryCard: "div",
}));
vi.mock("next-common/components/common/loadableContent", () => ({
  default: ({ children }) => children,
}));
vi.mock("@osn/icons/subsquare", () => ({ InfoDocs: () => null }));
vi.mock("next-common/utils", () => ({ cn: () => "" }));
vi.mock("next-common/lib/dynamic/popup", () => ({ default: () => null }));
vi.mock("next-common/components/comment/voteTag/referendaVoteTag", () => ({
  TagWrapper: "div",
}));
vi.mock("next-common/components/tags/state/styled", () => ({
  ThemedTag: "span",
}));
vi.mock("next-common/components/tooltip", () => ({ default: () => null }));
vi.mock("next-common/components/papiCallTreeView", () => ({
  default: () => null,
}));
vi.mock("next-common/utils/papi/convertPapiCallTreeToTableView", () => ({}));

function Prompt({ agendas }) {
  spends = useScheduledSpends(agendas, false);
  return null;
}

// v14 Treasury.spend_local, small compact amount and MultiAddress::Id(0).
function spend(amount, runtime = polkadot) {
  const bytes = new Uint8Array(36);
  bytes.set([runtime === polkadot ? 19 : 18, 3, amount << 2]);
  return bytes;
}
const label = "treasuryspendLocal";
const lookup = {
  blockNumber: 20,
  call: { type: "Lookup", value: { hash: "0xab", len: 36 } },
};
const inline = { blockNumber: 30, call: { type: "Inline", value: spend(3) } };

async function render(element = <SchedulerTable />) {
  await act(async () => root.render(element));
  await act(async () => vi.dynamicImportSettled());
  await act(async () => vi.dynamicImportSettled());
}

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  root = createRoot(container);
  showPrompt = true;
  agendas = [lookup];
  getValue = vi.fn().mockResolvedValue(spend(1));
  context = {
    api: { query: { Preimage: { PreimageFor: { getValue } } } },
    client: { _request: vi.fn(async () => polkadot) },
  };
});
afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it("shares metadata and identical lookups without combining scheduled spends", async () => {
  // Polkadot Utility.batch with two spends per scheduled execution.
  const batch = new Uint8Array([26, 0, 8, ...spend(1), ...spend(2)]);
  getValue.mockResolvedValue(batch);
  const call = { type: "Lookup", value: { hash: "0xab", len: batch.length } };
  agendas = [{ blockNumber: 20, call }, { blockNumber: 21, call }, inline];
  await render();
  expect(getValue).toHaveBeenCalledOnce();
  expect(context.client._request).toHaveBeenCalledOnce();
  expect(container.textContent).toBe("utilitybatchutilitybatch" + label);
  expect(
    spends.data.map(({ amount, scheduledBlock }) => [amount, scheduledBlock]),
  ).toEqual([
    ["1", 20],
    ["2", 20],
    ["1", 21],
    ["2", 21],
    ["3", 30],
  ]);
  expect(context.client._request).toHaveBeenCalledWith("state_getMetadata", []);
});

it("isolates lengths, clients, historical blocks and revisits", async () => {
  const raw = context.api;
  const request = context.client._request;
  const runtime = (hash) => (hash === "A" ? kusama : polkadot);
  request.mockImplementation(async (_, [hash]) => runtime(hash));
  getValue.mockImplementation(async ([, len], { at }) =>
    spend(len, runtime(at)),
  );
  agendas = [
    lookup,
    {
      blockNumber: 21,
      call: { type: "Lookup", value: { hash: "0xab", len: 37 } },
    },
  ];
  for (const hash of [null, "A", "B", "A"]) {
    context.blockHash = hash;
    context.api = hash ? new BlockPapi(raw, hash) : raw;
    await render();
    expect(container.textContent).toBe(label.repeat(2));
    expect(spends.data.map((s) => s.amount)).toEqual(["36", "37"]);
    if (hash)
      expect(getValue).toHaveBeenLastCalledWith(["0xab", 37], { at: hash });
  }
  expect(request).toHaveBeenCalledTimes(4);
  context.client = { _request: vi.fn(async () => polkadot) };
  getValue.mockResolvedValue(spend(4));
  await render();
  expect(container.textContent).toBe(label.repeat(2));
  expect(spends.data[0].amount).toBe("4");
  await render(null);
  context.client._request.mockResolvedValue(kusama);
  getValue.mockResolvedValue(spend(5, kusama));
  await render();
  expect(container.textContent).toBe(label.repeat(2));
  expect(spends.data[0].amount).toBe("5");
  expect(getValue).toHaveBeenCalledTimes(12);
});

it("falls back to a legacy hash key for both consumers and retries failures", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  getValue.mockRejectedValue(new Error("unavailable"));
  await render();
  expect(spends.count).toBe(0);
  agendas = [];
  await render();
  getValue.mockImplementation(async (key) =>
    Array.isArray(key) ? null : spend(2),
  );
  agendas = [lookup];
  await render();
  expect(container.textContent).toBe(label);
  expect(spends.data[0].amount).toBe("2");
  expect(getValue.mock.calls.slice(-2).map(([key]) => key)).toEqual([
    ["0xab", 36],
    "0xab",
  ]);
});

it("retries rejected metadata on the same page", async () => {
  agendas = [inline];
  const pending = Promise.withResolvers();
  context.client._request.mockReturnValueOnce(pending.promise);
  await render();
  await act(async () => pending.reject(new Error("offline")));
  expect(container.textContent).toBe("");
  expect(spends.error.message).toBe("offline");
  agendas = [];
  await render();
  agendas = [inline];
  await render();
  expect(container.textContent).toBe(label);
  expect(spends.count).toBe(1);
  expect(context.client._request).toHaveBeenCalledTimes(2);
});

it("aborts only after the last reader leaves and ignores late results", async () => {
  const pending = Promise.withResolvers();
  getValue.mockReturnValue(pending.promise);
  await render();
  const signal = getValue.mock.calls[0][1].signal;
  showPrompt = false;
  await render();
  expect(signal.aborted).toBe(false);
  agendas = [];
  await render();
  expect(signal.aborted).toBe(true);
  getValue.mockResolvedValue(spend(2));
  showPrompt = true;
  agendas = [lookup];
  await render();
  await act(async () => pending.resolve(spend(1)));
  expect(container.textContent).toBe(label);
  expect(spends.data[0].amount).toBe("2");
  expect(getValue).toHaveBeenCalledTimes(2);
});
