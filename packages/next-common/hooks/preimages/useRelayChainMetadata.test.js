import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { getRelayChainMetadataPromise } from "./useRelayChainMetadata";

vi.mock("next-common/context/chain", () => ({}));
vi.mock("@polkadot-api/substrate-bindings", () => ({
  metadata: { dec: (value) => value },
  unifyMetadata: (value) => value,
}));

let sockets;
beforeEach(() => {
  sockets = [];
  vi.useFakeTimers();
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.stubGlobal(
    "WebSocket",
    class {
      constructor(url) {
        this.url = url;
        sockets.push(this);
      }
      close = vi.fn();
      send = vi.fn();
      respond(result) {
        this.onmessage({ data: JSON.stringify({ id: 1, result }) });
      }
    },
  );
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("closes the slow socket, switches once and shares the decoded metadata", async () => {
  const nodes = [{ url: "slow" }, { url: "fast" }];
  const pending = getRelayChainMetadataPromise(nodes);
  expect(getRelayChainMetadataPromise(nodes)).toBe(pending);
  await vi.advanceTimersByTimeAsync(5000);
  expect(sockets[0].close).toHaveBeenCalledOnce();
  expect(sockets[1].url).toBe("fast");
  sockets[1].respond("ok");
  expect(await pending).toBe("ok");
  expect(sockets[1].close).toHaveBeenCalledOnce();
  expect(await getRelayChainMetadataPromise(nodes)).toBe("ok");
  expect(sockets).toHaveLength(2);
});

it("limits the wait to ten seconds and allows retry on a later visit", async () => {
  const nodes = [{ url: "a" }, { url: "b" }, { url: "c" }];
  const pending = getRelayChainMetadataPromise(nodes);
  await vi.advanceTimersByTimeAsync(10000);
  expect(await pending).toBeNull();
  expect(sockets).toHaveLength(2);
  const retry = getRelayChainMetadataPromise(nodes);
  sockets[2].respond("ready");
  expect(await retry).toBe("ready");
});
