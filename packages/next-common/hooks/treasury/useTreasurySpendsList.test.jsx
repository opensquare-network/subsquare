// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import nextApi from "next-common/services/nextApi";
import { EmptyList } from "next-common/utils/constants";
import useTreasurySpendsList from "./useTreasurySpendsList";

let root, router, pending, requests, current;
vi.mock("next/router", () => ({ useRouter: () => router }));
vi.mock("next-common/services/nextApi", () => ({
  default: { fetch: vi.fn() },
}));
vi.mock("next-common/utils/constants", () => ({
  EmptyList: { items: [], total: 0, page: 1, pageSize: 10 },
  defaultPageSize: 25,
}));
vi.mock("next-common/components/treasury/spends/pendingContext", () => ({
  usePendingSpendsFromContext: () => pending,
}));

function List() {
  current = useTreasurySpendsList();
  return null;
}

async function render(query = {}) {
  router.query = query;
  await act(async () => root.render(<List />));
}

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  root = createRoot(document.createElement("div"));
  requests = [];
  router = { isReady: true };
  pending = { loading: false, claimable: [] };
  nextApi.fetch.mockImplementation((path, params, { signal } = {}) => {
    const deferred = Promise.withResolvers();
    // Resolve even after cancellation to exercise the response guard.
    requests.push({ ...deferred, signal, params, path });
    return deferred.promise;
  });
});
afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

const first = { items: [{ index: 10 }], total: 70, page: 1, pageSize: 25 };
const third = { ...first, page: 3, items: [{ index: 55 }] };

it("keeps the pager during page changes and ignores late successes and errors", async () => {
  await render();
  expect(current.filtered).toBe(false);
  expect(requests[0]).toMatchObject({
    path: "treasury/spends",
    params: { page: 1, pageSize: 25, simple: true },
  });
  await act(async () => requests[0].resolve({ result: first }));
  await render({ page: "2" });
  await render({ page: "3" });
  expect(current).toMatchObject({ spends: first, loading: true });
  await act(async () => requests[1].resolve({ error: { status: 500 } }));
  expect(current).toMatchObject({ spends: first, loading: true });
  await render({ page: "2" });
  await render({ page: "3" });
  await act(async () => requests[4].resolve({ result: third }));
  await act(async () => requests[2].resolve({ result: first }));
  expect(current).toMatchObject({ spends: third, loading: false });
  expect(requests[3].signal.aborted).toBe(true);
});

it("isolates status, asset and page size changes and clears failed results", async () => {
  await render();
  await act(async () => requests[0].resolve({ result: first }));
  await render({ status: "pending" });
  expect(current).toMatchObject({ spends: EmptyList, loading: true });
  await render({ status: "pending", symbol: "USDT" });
  await render({ status: "pending", symbol: "USDT", page_size: "10" });
  expect(requests[3].params).toEqual({
    page: 1,
    pageSize: "10",
    simple: true,
    status: "Pending",
    symbol: "USDT",
  });
  await act(async () => requests[3].resolve({ error: { status: 503 } }));
  await act(async () => requests[1].resolve({ result: first }));
  expect(current).toMatchObject({ spends: EmptyList, loading: false });
  expect(requests[2].signal.aborted).toBe(true);
  expect(current.filtered).toBe(true);

  await act(async () => current.retry());
  expect(current.loading).toBe(true);
  expect(requests[4].params).toEqual(requests[3].params);
  await act(async () => requests[4].resolve({ result: EmptyList }));
  expect(current).toEqual({
    spends: EmptyList,
    loading: false,
    filtered: true,
    retry: null,
  });
});

it("waits for claimable IDs and invalidates requests even when the next list is empty", async () => {
  await render();
  pending.loading = true;
  await render({ valid_only: "true" });
  await act(async () => requests[0].resolve({ result: first }));
  expect(current).toMatchObject({ spends: EmptyList, loading: true });
  expect(requests).toHaveLength(1);
  pending = { loading: false, claimable: [5, 8] };
  await render({ valid_only: true });
  expect(requests[1].params).toEqual({
    page: 1,
    pageSize: 25,
    simple: true,
    valid_only: true,
    ids: "5,8",
  });
  pending.claimable = [8];
  await render({ valid_only: "true" });
  expect(requests[2].params.ids).toBe("8");
  pending.claimable = [];
  await render({ valid_only: "true" });
  await act(async () => requests[2].resolve({ result: first }));
  expect(current).toMatchObject({ spends: EmptyList, loading: false });
  expect(requests).toHaveLength(3);
  expect(requests.every(({ signal }) => signal.aborted)).toBe(true);
});

it("ignores a late rejection and settles the active request on failure", async () => {
  await render();
  await render({ page: "2" });
  await act(async () => requests[0].reject(new Error("cancelled")));
  expect(current.loading).toBe(true);
  await act(async () => requests[1].reject(new Error("offline")));
  expect(current).toMatchObject({ spends: EmptyList, loading: false });
});

it("skips unready routes, ignores unrelated claimable updates and aborts on unmount", async () => {
  router.isReady = false;
  await render();
  expect(requests).toHaveLength(0);
  router.isReady = true;
  await render({ valid_only: "false" });
  pending = { loading: true, claimable: [1] };
  await render();
  expect(requests).toHaveLength(1);
  expect(requests[0].signal.aborted).toBe(false);
  await act(async () => root.render(null));
  expect(requests[0].signal.aborted).toBe(true);
});
