// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useSchedulerAgendasWithScanHeight } from "./useSchedulerAgendas";
import useScheduledSpends from "./useScheduledSpends";
import BlockPapi from "next-common/utils/papiUtils/blockPapi.mjs";

let root, context, current;
vi.mock("next-common/context/papi", () => ({
  useContextPapi: () => context,
  useContextPapiApi: () => context.api,
}));
vi.mock("@polkadot-api/substrate-bindings", () => ({
  metadata: { dec: (raw) => raw },
  unifyMetadata: (metadata) => metadata,
}));
vi.mock("@polkadot-api/metadata-builders", () => ({
  getLookupFn: (metadata) => metadata,
  getDynamicBuilder: (metadata) => ({ buildDefinition: () => metadata }),
}));

function makeApi(entries = []) {
  return {
    query: {
      Scheduler: { Agenda: { getEntries: vi.fn(async () => entries) } },
      Preimage: { PreimageFor: { getValue: vi.fn() } },
    },
  };
}

function codec(amount) {
  return {
    dec: vi.fn(() => ({
      type: "Treasury",
      value: { type: "spend_local", value: { amount, beneficiary: "alice" } },
    })),
  };
}

const inline = { blockNumber: 17, call: { type: "Inline", value: "0x01" } };
const lookup = {
  blockNumber: 20,
  call: { type: "Lookup", value: { hash: "0xab", len: 1 } },
};
const entries = [
  { keyArgs: [20], value: [{ origin: { value: { type: "Root" } } }] },
  { keyArgs: [17], value: [{ maybeId: "task" }] },
];

function Agendas({ height }) {
  current = useSchedulerAgendasWithScanHeight(height);
  return null;
}

function Spends({ agendas, loading = false }) {
  current = useScheduledSpends(agendas, loading);
  return null;
}

async function render(element) {
  await act(async () => root.render(element));
  await act(async () => vi.dynamicImportSettled());
}

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  root = createRoot(document.createElement("div"));
  context = {
    api: makeApi(entries),
    client: { _request: vi.fn(async () => codec(1n)) },
  };
});

afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it("derives sorted rows from the current height without refetching", async () => {
  await render(<Agendas height={17} />);
  expect(current.filteredData).toEqual([
    expect.objectContaining({ blockNumber: 20, originRole: "Root" }),
  ]);
  await render(<Agendas height={null} />);
  expect(current.filteredData.map((item) => item.blockNumber)).toEqual([
    17, 20,
  ]);
  expect(current.data[0].maybeId).toBe("task");
  expect(context.api.query.Scheduler.Agenda.getEntries).toHaveBeenCalledTimes(
    1,
  );
});

it("clears rows while switching APIs and ignores stale successes and errors", async () => {
  await render(<Agendas height={0} />);
  const first = Promise.withResolvers();
  const second = Promise.withResolvers();
  const last = Promise.withResolvers();
  const old = makeApi(first.promise);
  for (const api of [old, makeApi(second.promise), makeApi(last.promise)]) {
    context.api = api;
    await render(<Agendas height={0} />);
    expect(current).toMatchObject({
      data: [],
      filteredData: [],
      loading: true,
    });
  }
  expect(
    old.query.Scheduler.Agenda.getEntries.mock.calls[0][0].signal.aborted,
  ).toBe(true);
  await act(async () => second.reject(new Error("stale")));
  expect(current.loading).toBe(true);
  await act(async () => last.resolve([]));
  await act(async () => first.resolve(entries));
  expect(current).toMatchObject({ data: [], loading: false, error: null });
});

it("settles an agenda error and recovers on reconnect", async () => {
  const error = new Error("RPC failed");
  context.api.query.Scheduler.Agenda.getEntries.mockRejectedValueOnce(error);
  await render(<Agendas height={0} />);
  expect(current).toMatchObject({ error, loading: false, data: [] });
  context.api = null;
  await render(<Agendas />);
  expect(current).toMatchObject({ error: null, loading: true });
  context.api = makeApi(entries);
  await render(<Agendas height={0} />);
  expect(current.filteredData).toHaveLength(2);
});

it("reuses the codec only for the same client and block", async () => {
  await render(<Spends agendas={[inline]} />);
  await render(<Spends agendas={[inline]} />);
  expect(context.client._request).toHaveBeenCalledTimes(1);
  context.client = { _request: vi.fn(async () => codec(2n)) };
  await render(<Spends agendas={[inline]} />);
  expect(current.data[0].amount).toBe("2");
  context.blockHash = "0x99";
  const raw = context.api;
  context.api = new BlockPapi(raw, context.blockHash);
  raw.query.Preimage.PreimageFor.getValue.mockResolvedValue("0x02");
  await render(<Spends agendas={[lookup]} />);
  expect(context.client._request).toHaveBeenLastCalledWith(
    "state_getMetadata",
    ["0x99"],
  );
  expect(raw.query.Preimage.PreimageFor.getValue).toHaveBeenCalledWith(
    ["0xab", 1],
    { at: "0x99" },
  );
  expect(current.data[0].scheduledBlock).toBe(20);
});

it("never caches a late codec or starts its pending preimage reads", async () => {
  const pending = Promise.withResolvers();
  context.client._request.mockReturnValueOnce(pending.promise);
  await render(<Spends agendas={[lookup]} />);
  expect(context.client._request).toHaveBeenCalledTimes(1);
  context.client = { _request: vi.fn(async () => codec(3n)) };
  await render(<Spends agendas={[inline]} />);
  await act(async () => pending.resolve(codec(9n)));
  await render(<Spends agendas={[inline]} />);
  expect(current.data[0].amount).toBe("3");
  expect(context.client._request).toHaveBeenCalledTimes(1);
  expect(
    context.api.query.Preimage.PreimageFor.getValue,
  ).not.toHaveBeenCalled();
});

it("keeps valid spends when a single preimage lookup fails", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  context.api.query.Preimage.PreimageFor.getValue.mockRejectedValueOnce(
    new Error("missing preimage"),
  );
  await render(<Spends agendas={[lookup, inline]} />);
  expect(current).toMatchObject({ loading: false, count: 1, error: null });
  expect(current.data[0].scheduledBlock).toBe(17);
});

it("stops preimage processing on input changes and unmount", async () => {
  const pending = Promise.withResolvers();
  const read = context.api.query.Preimage.PreimageFor.getValue;
  read.mockReturnValue(pending.promise);
  await render(<Spends agendas={[inline]} />);
  await render(<Spends agendas={[lookup, lookup]} />);
  expect(current).toMatchObject({ loading: true, count: 0 });
  await render(null);
  expect(read.mock.calls[0][1].signal.aborted).toBe(true);
  await act(async () => pending.resolve("0x01"));
  expect(read).toHaveBeenCalledTimes(1);
});

it("skips empty or pending agendas and recovers from metadata errors", async () => {
  await render(<Spends agendas={[]} />);
  expect(current).toMatchObject({ loading: false, count: 0 });
  await render(<Spends agendas={[inline]} loading />);
  expect(current.loading).toBe(true);
  expect(context.client._request).not.toHaveBeenCalled();
  const error = new Error("metadata unavailable");
  context.client._request.mockRejectedValueOnce(error);
  await render(<Spends agendas={[inline]} />);
  expect(current).toMatchObject({ error, loading: false, count: 0 });
  await render(<Spends agendas={[inline]} />);
  expect(current).toMatchObject({ error: null, loading: false, count: 1 });
});
