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
