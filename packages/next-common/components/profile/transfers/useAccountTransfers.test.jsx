// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import useAccountTransfers from "./useAccountTransfers";

let root;
let current;

function Probe(props) {
  current = useAccountTransfers(props);
  return null;
}

async function show(props) {
  await act(async () => root.render(<Probe {...props} />));
}

async function flush() {
  await act(async () => {});
}

function deferred() {
  return Promise.withResolvers();
}

function jsonResponse(data) {
  return { ok: true, statusText: "OK", json: async () => data };
}

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  root = createRoot(document.createElement("div"));
});

afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it("loads transfers for the current address and page", async () => {
  const fetchMock = vi.fn().mockResolvedValue(
    jsonResponse({
      items: [{ eventIndex: 1 }],
      total: 3,
      pageSize: 25,
    }),
  );
  vi.stubGlobal("fetch", fetchMock);

  await show({ apiDomain: "polkadot", address: "addr-a", page: 1 });
  await flush();

  expect(fetchMock).toHaveBeenCalledTimes(1);
  const [url, options] = fetchMock.mock.calls[0];
  expect(url).toBe(
    "https://polkadot-api.statescan.io/accounts/addr-a/transfers?page=0&page_size=25",
  );
  expect(options.signal).toBeInstanceOf(AbortSignal);
  expect(current.loading).toBe(false);
  expect(current.error).toBeNull();
  expect(current.transfers).toEqual({
    items: [{ eventIndex: 1 }],
    total: 3,
    pageSize: 25,
  });
});

it("drops a late response from the previous page and resets state immediately", async () => {
  const pageOne = deferred();
  const pageTwo = deferred();
  const fetchMock = vi.fn((url) =>
    url.includes("page=0") ? pageOne.promise : pageTwo.promise,
  );
  vi.stubGlobal("fetch", fetchMock);

  await show({ apiDomain: "polkadot", address: "addr-a", page: 1 });
  await show({ apiDomain: "polkadot", address: "addr-a", page: 2 });

  expect(current.loading).toBe(true);
  expect(current.transfers).toBeNull();
  expect(fetchMock.mock.calls[0][1].signal.aborted).toBe(true);

  pageTwo.resolve(jsonResponse({ items: [{ eventIndex: 2 }], total: 2 }));
  await flush();
  expect(current.transfers).toEqual({
    items: [{ eventIndex: 2 }],
    total: 2,
  });

  pageOne.resolve(jsonResponse({ items: [{ eventIndex: 1 }], total: 9 }));
  await flush();
  expect(current.transfers).toEqual({
    items: [{ eventIndex: 2 }],
    total: 2,
  });
});

it("keeps the pagination summary while another page loads for the same address", async () => {
  const pageTwo = deferred();
  const fetchMock = vi
    .fn()
    .mockResolvedValueOnce(
      jsonResponse({ items: [{ eventIndex: 1 }], total: 60, pageSize: 25 }),
    )
    .mockReturnValueOnce(pageTwo.promise);
  vi.stubGlobal("fetch", fetchMock);

  await show({ apiDomain: "polkadot", address: "addr-a", page: 1 });
  await flush();
  expect(current.total).toBe(60);
  expect(current.pageSize).toBe(25);

  await show({ apiDomain: "polkadot", address: "addr-a", page: 2 });
  expect(current.loading).toBe(true);
  expect(current.transfers).toBeNull();
  expect(current.total).toBe(60);
  expect(current.pageSize).toBe(25);

  pageTwo.resolve(
    jsonResponse({ items: [{ eventIndex: 26 }], total: 60, pageSize: 25 }),
  );
  await flush();
  expect(current.transfers.items).toEqual([{ eventIndex: 26 }]);
  expect(current.total).toBe(60);
});

it("retains the server's pagination on failure and retry until a confirmed zero", async () => {
  const retry = deferred();
  const fetchMock = vi
    .fn()
    .mockResolvedValueOnce(jsonResponse({ items: [], total: 63, pageSize: 20 }))
    .mockRejectedValueOnce(new Error("offline"))
    .mockReturnValueOnce(retry.promise);
  vi.stubGlobal("fetch", fetchMock);
  const account = { apiDomain: "polkadot", address: "addr-a" };
  await show({ ...account, page: 1 });
  await show({ ...account, page: 2 });

  expect(current.error?.message).toBe("offline");
  expect(current).toMatchObject({ transfers: null, total: 63, pageSize: 20 });
  await act(async () => current.retry());
  expect(current).toMatchObject({ loading: true, total: 63, pageSize: 20 });
  expect(fetchMock.mock.calls[2][0]).toBe(fetchMock.mock.calls[1][0]);

  retry.resolve(jsonResponse({ items: [], total: 0, pageSize: 25 }));
  await flush();
  expect(current).toMatchObject({ error: null, total: 0, pageSize: 25 });
});

it.each([{ address: "addr-b" }, { apiDomain: "kusama" }])(
  "clears the previous summary while loading and after failure for %o",
  async (change) => {
    const next = deferred();
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(jsonResponse({ total: 63, pageSize: 20 }))
        .mockReturnValueOnce(next.promise),
    );
    const props = { apiDomain: "polkadot", address: "addr-a", page: 1 };
    await show(props);
    await show({ ...props, ...change });
    expect(current.loading).toBe(true);
    expect(current.total).toBeUndefined();
    expect(current.pageSize).toBeUndefined();

    next.resolve({ ok: false, statusText: "Service Unavailable" });
    await flush();
    expect(current.error?.message).toBe("Service Unavailable");
    expect(current.total).toBeNull();
    expect(current.pageSize).toBeUndefined();
  },
);

it("drops a late response from the previous address", async () => {
  const firstAddress = deferred();
  const secondAddress = deferred();
  const fetchMock = vi.fn((url) =>
    url.includes("addr-a") ? firstAddress.promise : secondAddress.promise,
  );
  vi.stubGlobal("fetch", fetchMock);

  await show({ apiDomain: "polkadot", address: "addr-a", page: 1 });
  await show({ apiDomain: "polkadot", address: "addr-b", page: 1 });

  expect(current.loading).toBe(true);
  expect(current.transfers).toBeNull();
  expect(fetchMock.mock.calls[0][1].signal.aborted).toBe(true);

  secondAddress.resolve(
    jsonResponse({ items: [{ eventIndex: 20 }], total: 1 }),
  );
  await flush();
  expect(current.transfers.items).toEqual([{ eventIndex: 20 }]);

  firstAddress.resolve(jsonResponse({ items: [{ eventIndex: 10 }], total: 5 }));
  await flush();
  expect(current.transfers.items).toEqual([{ eventIndex: 20 }]);
});

it("reports request failures and retries", async () => {
  const fetchMock = vi
    .fn()
    .mockResolvedValueOnce({ ok: false, statusText: "Service Unavailable" })
    .mockResolvedValueOnce(
      jsonResponse({ items: [{ eventIndex: 3 }], total: 1 }),
    );
  vi.stubGlobal("fetch", fetchMock);

  await show({ apiDomain: "polkadot", address: "addr-a", page: 1 });
  await flush();
  expect(current.loading).toBe(false);
  expect(current.transfers).toBeNull();
  expect(current.error?.message).toBe("Service Unavailable");
  expect(current.total).toBeNull();

  await act(async () => current.retry());
  await flush();
  expect(fetchMock).toHaveBeenCalledTimes(2);
  expect(current.loading).toBe(false);
  expect(current.error).toBeNull();
  expect(current.transfers.items).toEqual([{ eventIndex: 3 }]);
});

it("does not request without an address or api domain", async () => {
  const fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);

  await show({ apiDomain: null, address: "addr-a", page: 1 });
  expect(current.loading).toBe(false);
  expect(current.error).toBeNull();
  expect(fetchMock).not.toHaveBeenCalled();

  await show({ apiDomain: "polkadot", address: null, page: 1 });
  expect(current.loading).toBe(false);
  expect(fetchMock).not.toHaveBeenCalled();
});
