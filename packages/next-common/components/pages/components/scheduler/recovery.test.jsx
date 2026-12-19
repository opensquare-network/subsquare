// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { PapiProvider } from "next-common/context/papi";
import { getPapi, getPapiPallets } from "next-common/services/chain/papi";
import PageProvider from "next-common/context/page";
import SchedulerTable from "./table";

let root, container, endpoint, height, getEntries;
vi.mock("react-redux", () => ({ useSelector: () => endpoint }));
vi.mock("next-common/store/reducers/nodeSlice", () => ({
  currentNodeSelector: vi.fn(),
}));
vi.mock("next-common/services/chain/papi", () => ({
  getPapi: vi.fn(),
  getPapiPallets: vi.fn(),
}));
vi.mock("next-common/hooks/ahm/useAhmLatestheight", () => ({
  default: () => height,
}));
vi.mock("next-common/utils/consts/isAssetHubMigrated", () => ({
  isAssetHubMigrated: () => true,
}));
vi.mock("./columns", () => ({ useColumnsDef: () => [] }));
vi.mock("./context", () => ({
  ExecutionTimeProvider: ({ children }) => children,
}));
vi.mock("./scheduledTreasurySpendPrompt", () => ({ default: () => null }));
vi.mock("next-common/components/styled/containers/secondaryCard", () => ({
  SecondaryCard: "div",
}));
vi.mock("next-common/components/dataList", () => ({
  MapDataList: ({ loading, data, noDataText }) =>
    loading ? "loading" : data.length ? data[0].blockNumber : noDataText,
}));

const rows = [{ keyArgs: [25], value: [{}] }];
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.useFakeTimers();
  endpoint = "first";
  height = 20;
  getEntries = vi.fn().mockResolvedValue(rows);
  getPapi.mockImplementation(() => ({
    api: { query: { Scheduler: { Agenda: { getEntries } } } },
    client: { destroy: vi.fn() },
  }));
  getPapiPallets.mockResolvedValue([]);
  container = document.createElement("div");
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.resetAllMocks();
  vi.unstubAllGlobals();
});
async function render() {
  await act(async () =>
    root.render(
      <PageProvider pageProperties={{ scanHeight: 100, relayScanHeight: 0 }}>
        <PapiProvider>
          <SchedulerTable />
        </PapiProvider>
      </PageProvider>,
    ),
  );
}
async function retry() {
  const button = container.querySelector("button");
  expect(button?.textContent).toContain("Retry");
  await act(async () => button.click());
}

it("reports a failed connection immediately and retries the same endpoint", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  getPapiPallets.mockRejectedValueOnce(new Error("metadata unavailable"));
  await render();
  expect(container.textContent).toContain("Failed to connect");
  expect(getEntries).not.toHaveBeenCalled();
  await retry();
  expect(container.textContent).toBe("25");
  expect(getPapi.mock.calls.map(([url]) => url)).toEqual(["first", "first"]);
  expect(getPapi.mock.results[0].value.client.destroy).toHaveBeenCalledOnce();
});

it("allows replacing stalled metadata and ignores the old result", async () => {
  const late = Promise.withResolvers();
  getPapiPallets.mockReturnValueOnce(late.promise);
  await render();
  expect(container.textContent).toBe("loading");
  act(() => vi.advanceTimersByTime(15000));
  expect(getPapi).toHaveBeenCalledOnce();
  await retry();
  expect(getPapi.mock.results[0].value.client.destroy).toHaveBeenCalledOnce();
  await act(async () => late.resolve([]));
  expect(container.textContent).toBe("25");
  expect(getEntries).toHaveBeenCalledOnce();
});

it("lets a slow request finish without restarting the client or the agenda", async () => {
  const metadata = Promise.withResolvers();
  const agenda = Promise.withResolvers();
  getPapiPallets.mockReturnValueOnce(metadata.promise);
  getEntries.mockReturnValueOnce(agenda.promise);
  await render();
  act(() => vi.advanceTimersByTime(14999));
  expect(container.textContent).toBe("loading");
  act(() => vi.advanceTimersByTime(1));
  expect(container.textContent).toContain("Still connecting");
  await act(async () => metadata.resolve([]));
  expect(container.textContent).toContain("Still loading scheduled calls");
  await act(async () => agenda.resolve(rows));
  expect(container.textContent).toBe("25");
  expect(getPapi).toHaveBeenCalledOnce();
  expect(getEntries).toHaveBeenCalledOnce();
});

it("retries agenda errors and stalled reads without replacing the client", async () => {
  const late = Promise.withResolvers();
  getEntries
    .mockRejectedValueOnce(new Error("offline"))
    .mockReturnValueOnce(late.promise);
  await render();
  expect(container.textContent).toContain("Failed to load scheduled calls");
  await retry();
  expect(container.textContent).toBe("loading");
  act(() => vi.advanceTimersByTime(15000));
  const [{ signal }] = getEntries.mock.calls[1];
  expect(signal.aborted).toBe(false);
  await retry();
  expect(signal.aborted).toBe(true);
  await act(async () => late.resolve([]));
  expect(container.textContent).toBe("25");
  expect(getPapi).toHaveBeenCalledOnce();
});

it("waits for the relay height without refetching or using the local height", async () => {
  height = null;
  await render();
  act(() => vi.advanceTimersByTime(15000));
  expect(container.textContent).toContain("Waiting for block height");
  expect(container.querySelector("button")).toBeNull();
  height = 20;
  await render();
  expect(container.textContent).toBe("25");
  expect(getEntries).toHaveBeenCalledOnce();
});

it("settles an empty agenda without waiting for height and drops a previous node's error", async () => {
  height = null;
  getEntries
    .mockRejectedValueOnce(new Error("offline"))
    .mockResolvedValueOnce([]);
  await render();
  expect(container.textContent).toContain("Failed to load scheduled calls");
  endpoint = "second";
  await render();
  expect(container.textContent).toBe("No data");
});
