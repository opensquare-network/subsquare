import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { useChainSettings } from "next-common/context/chain";
import useRelayChainMetadata, {
  getRelayChainMetadataPromise,
} from "./useRelayChainMetadata";

vi.mock("next-common/context/chain", () => ({ useChainSettings: vi.fn() }));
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

function renderLoader(enabled) {
  let loader;
  function Probe() {
    loader = useRelayChainMetadata(enabled);
    return null;
  }
  renderToString(createElement(Probe));
  return loader;
}

it("only enables relay reads for migrated hubs and leaves sockets closed until needed", async () => {
  const relayChainEndpoints = [{ url: "relay" }];
  useChainSettings.mockReturnValue({ relayChainEndpoints });
  expect(renderLoader(true)).toBeNull();
  useChainSettings.mockReturnValue({
    relayChainEndpoints,
    assethubMigration: { migrated: true },
  });
  expect(renderLoader(false)).toBeNull();
  const first = renderLoader(true);
  const second = renderLoader(true);
  expect(sockets).toHaveLength(0);
  const work = Promise.all([first(), second()]);
  expect(sockets).toHaveLength(1);
  sockets[0].respond("shared");
  expect(await work).toEqual(["shared", "shared"]);
  expect(await second()).toBe("shared");
  expect(sockets).toHaveLength(1);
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
