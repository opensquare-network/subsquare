import { afterEach, expect, it, vi } from "vitest";
import { createProviderPool } from "./providerPool";

function setup() {
  const WsProvider = vi.fn(
    class {
      disconnect = vi.fn().mockResolvedValue();
    },
  );
  const loadApi = vi.fn().mockResolvedValue({ WsProvider });
  return { WsProvider, loadApi, getApiProvider: createProviderPool(loadApi) };
}

function setupPendingImport() {
  const pool = setup();
  const loading = Promise.withResolvers();
  pool.loadApi.mockReturnValue(loading.promise);
  return {
    ...pool,
    finishImport: () => loading.resolve({ WsProvider: pool.WsProvider }),
  };
}

afterEach(() => vi.restoreAllMocks());

it("shares concurrent requests and disconnects only after the last owner leaves", async () => {
  const { getApiProvider, WsProvider, finishImport } = setupPendingImport();
  const page = new AbortController();
  const preview = new AbortController();
  const pending = Promise.all([
    getApiProvider("a", page.signal),
    getApiProvider("a", preview.signal),
  ]);
  expect(WsProvider).not.toHaveBeenCalled();
  finishImport();
  const [api, other] = await pending;
  expect(api).toBe(other);
  expect(WsProvider).toHaveBeenCalledExactlyOnceWith("a", 1000);
  preview.abort();
  expect(api.disconnect).not.toHaveBeenCalled();
  page.abort();
  expect(api.disconnect).toHaveBeenCalledOnce();
  const fresh = new AbortController();
  expect(await getApiProvider("a", fresh.signal)).not.toBe(api);
  expect(WsProvider).toHaveBeenCalledTimes(2);
  fresh.abort();
});

it("does not open a socket after a cancelled dynamic import", async () => {
  const { getApiProvider, WsProvider, loadApi, finishImport } =
    setupPendingImport();
  const controller = new AbortController();
  const pending = getApiProvider("a", controller.signal);
  expect(loadApi).toHaveBeenCalledOnce();
  controller.abort();
  finishImport();
  await expect(pending).rejects.toMatchObject({ name: "AbortError" });
  expect(WsProvider).not.toHaveBeenCalled();
});

it("does not retain a cancelled caller alongside an active one during import", async () => {
  const { getApiProvider, WsProvider, finishImport } = setupPendingImport();
  const page = new AbortController();
  const preview = new AbortController();
  const active = getApiProvider("a", page.signal);
  const cancelled = getApiProvider("a", preview.signal);
  preview.abort();
  finishImport();
  await expect(cancelled).rejects.toMatchObject({ name: "AbortError" });
  const socket = await active;
  expect(WsProvider).toHaveBeenCalledExactlyOnceWith("a", 1000);
  expect(socket.disconnect).not.toHaveBeenCalled();
  page.abort();
  expect(socket.disconnect).toHaveBeenCalledOnce();
});

it("releases all requests using the same signal with one disconnect", async () => {
  const { getApiProvider } = setup();
  const owner = new AbortController();
  const first = await getApiProvider("a", owner.signal);
  expect(await getApiProvider("a", owner.signal)).toBe(first);
  const second = await getApiProvider("b", owner.signal);
  expect(second).not.toBe(first);
  owner.abort();
  expect(first.disconnect).toHaveBeenCalledOnce();
  expect(second.disconnect).toHaveBeenCalledOnce();
});

it("keeps a socket acquired without a signal after a preview ends", async () => {
  const { getApiProvider, WsProvider } = setup();
  const preview = new AbortController();
  const socket = await getApiProvider("a", preview.signal);
  expect(await getApiProvider("a")).toBe(socket);
  preview.abort();
  expect(socket.disconnect).not.toHaveBeenCalled();
  expect(await getApiProvider("a")).toBe(socket);
  expect(WsProvider).toHaveBeenCalledOnce();
});

it("keeps other owners when a repeated signal aborts", async () => {
  const { getApiProvider } = setup();
  const page = new AbortController();
  const preview = new AbortController();
  const socket = await getApiProvider("a", page.signal);
  expect(await getApiProvider("a", preview.signal)).toBe(socket);
  expect(await getApiProvider("a", preview.signal)).toBe(socket);
  preview.abort();
  expect(socket.disconnect).not.toHaveBeenCalled();
  page.abort();
  expect(socket.disconnect).toHaveBeenCalledOnce();
});

it("evicts a closing socket even if disconnect later rejects", async () => {
  const { getApiProvider } = setup();
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  const page = new AbortController();
  const socket = await getApiProvider("a", page.signal);
  const closing = Promise.withResolvers();
  socket.disconnect.mockReturnValueOnce(closing.promise);
  page.abort();
  expect(socket.disconnect).toHaveBeenCalledOnce();
  const fresh = await getApiProvider("a");
  expect(fresh).not.toBe(socket);
  const error = new Error("offline");
  closing.reject(error);
  expect(await getApiProvider("a")).toBe(fresh);
  expect(warn).toHaveBeenCalledExactlyOnceWith("RPC disconnect failed", error);
  expect(fresh.disconnect).not.toHaveBeenCalled();
});
