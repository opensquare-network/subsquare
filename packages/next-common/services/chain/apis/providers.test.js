import { expect, it, vi } from "vitest";
import { WsProvider } from "@polkadot/api";
import getApiProvider from "./providers";

vi.mock("@polkadot/api", () => ({
  WsProvider: vi.fn(
    class {
      disconnect = vi.fn().mockResolvedValue();
    },
  ),
}));

it("shares concurrent requests and disconnects only after the last owner leaves", async () => {
  const page = new AbortController();
  const preview = new AbortController();
  const [api, other] = await Promise.all([
    getApiProvider("a", page.signal),
    getApiProvider("a", preview.signal),
  ]);
  expect(api).toBe(other);
  expect(WsProvider).toHaveBeenCalledOnce();
  preview.abort();
  expect(api.disconnect).not.toHaveBeenCalled();
  page.abort();
  expect(api.disconnect).toHaveBeenCalledOnce();
  const fresh = new AbortController();
  expect(await getApiProvider("a", fresh.signal)).not.toBe(api);
  fresh.abort();
});

it("does not open a socket after a cancelled dynamic import", async () => {
  const controller = new AbortController();
  const pending = getApiProvider("b", controller.signal);
  controller.abort();
  await expect(pending).rejects.toMatchObject({ name: "AbortError" });
  expect(WsProvider).not.toHaveBeenCalledWith("b", expect.anything());
});

it("releases all requests using the same signal with one disconnect", async () => {
  const owner = new AbortController();
  const first = await getApiProvider("shared", owner.signal);
  expect(await getApiProvider("shared", owner.signal)).toBe(first);
  owner.abort();
  expect(first.disconnect).toHaveBeenCalledOnce();
});

it("keeps a socket acquired without a signal after a preview ends", async () => {
  const preview = new AbortController();
  const socket = await getApiProvider("persistent", preview.signal);
  expect(await getApiProvider("persistent")).toBe(socket);
  preview.abort();
  expect(socket.disconnect).not.toHaveBeenCalled();
  expect(await getApiProvider("persistent")).toBe(socket);
});
