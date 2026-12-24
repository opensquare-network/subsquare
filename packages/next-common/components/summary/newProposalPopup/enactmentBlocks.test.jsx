// @vitest-environment jsdom
import { TypeRegistry } from "@polkadot/types";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import EnactmentBlocks from "./enactmentBlocks";

vi.mock("next-common/context/api", () => ({ useContextApi: () => api }));
vi.mock("next-common/context/chain", () => ({
  useChain: () => "polkadot",
  useChainSettings: () => ({ assethubMigration: { migrated } }),
}));
vi.mock("next-common/services/chain/api", () => ({}));
vi.mock("next-common/components/popup/label", () => ({ default: () => null }));
vi.mock("next-common/components/tab", () => ({
  default: ({ setSelectedTabId }) => (
    <button onClick={() => setSelectedTabId("at")}>At Block</button>
  ),
}));
vi.mock("next-common/lib/input/number", () => ({
  default: ({ value, onValueChange }) => (
    <input value={value ?? ""} onInput={(e) => onValueChange(e.target.value)} />
  ),
}));

const registry = new TypeRegistry();
const block = (height) => registry.createType("BlockNumber", height);
const setEnactment = vi.fn();
let api, migrated, root, container, publish;
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.useFakeTimers();
  container = document.createElement("div");
  root = createRoot(container);
  migrated = false;
  const subscribeNewHeads = vi.fn(async (callback) => {
    publish = (height) => callback({ number: block(height) });
    publish(500);
    return vi.fn();
  });
  api = {
    derive: { chain: { bestNumber: async () => block(500) } },
    rpc: { chain: { subscribeNewHeads } },
  };
});
afterEach(() => {
  act(() => root.unmount());
  vi.runOnlyPendingTimers();
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

async function renderField() {
  await act(async () =>
    root.render(<EnactmentBlocks setEnactment={setEnactment} />),
  );
}

async function openAtBlock() {
  await renderField();
  expect(setEnactment).toHaveBeenLastCalledWith({ after: 100 });
  act(() => container.querySelector("button").click());
  return container.querySelector("input");
}

function enterBlock(input, value) {
  input.value = value;
  act(() => input.dispatchEvent(new Event("input", { bubbles: true })));
}

function relayNode(height) {
  const stop = vi.fn();
  const query = vi.fn(async (callback) => {
    if (!callback) return height == null ? undefined : block(height);
    if (height != null) callback(block(height));
    return stop;
  });
  query.key = () => "lastRelayChainBlockNumber";
  api = {
    ...api,
    query: { parachainSystem: { lastRelayChainBlockNumber: query } },
  };
  return {
    query,
    stop,
    emit(value) {
      act(() => {
        for (const [callback] of query.mock.calls) callback?.(block(value));
      });
    },
  };
}

it("revalidates the entered block as best advances or rolls back", async () => {
  const relay = relayNode(900);
  const input = await openAtBlock();
  expect(relay.query).not.toHaveBeenCalled();
  expect.soft(input.value).toBe("1500");
  enterBlock(input, "600");
  expect(setEnactment).toHaveBeenLastCalledWith({ at: 600 });
  act(() => publish(601));
  expect(input.value).toBe("600");
  expect(setEnactment).toHaveBeenLastCalledWith();
  act(() => publish(600));
  expect(setEnactment).toHaveBeenLastCalledWith({ at: 600 });

  enterBlock(input, "");
  act(() => publish(602));
  expect(input.value).toBe("");
  expect(setEnactment).toHaveBeenLastCalledWith();
});

it("revalidates against live relay heights without overwriting edits or subscribing to hub heads", async () => {
  migrated = true;
  const relay = relayNode(900);
  const input = await openAtBlock();
  expect(setEnactment).toHaveBeenLastCalledWith({ at: 1900 });
  relay.emit(901);
  expect(input.value).toBe("1900");
  enterBlock(input, "950");
  expect(setEnactment).toHaveBeenLastCalledWith({ at: 950 });
  relay.emit(951);
  expect(input.value).toBe("950");
  expect(setEnactment).toHaveBeenLastCalledWith();
  relay.emit(950);
  expect(setEnactment).toHaveBeenLastCalledWith({ at: 950 });
  enterBlock(input, "");
  relay.emit(952);
  expect(input.value).toBe("");
  expect(setEnactment).toHaveBeenLastCalledWith();
  expect(relay.query).toHaveBeenCalledExactlyOnceWith(expect.any(Function));
  expect(api.rpc.chain.subscribeNewHeads).not.toHaveBeenCalled();
});

it("waits for the new node and ignores late relay updates while retaining the entered block", async () => {
  migrated = true;
  const first = relayNode(900);
  const input = await openAtBlock();
  enterBlock(input, "950");
  expect(setEnactment).toHaveBeenLastCalledWith({ at: 950 });

  const second = relayNode();
  await renderField();
  expect(setEnactment).toHaveBeenLastCalledWith();
  first.emit(901);
  expect(setEnactment).toHaveBeenLastCalledWith();
  second.emit(925);
  first.emit(999);
  expect(input.value).toBe("950");
  expect(setEnactment).toHaveBeenLastCalledWith({ at: 950 });
  vi.runOnlyPendingTimers();
  expect(first.stop).toHaveBeenCalledOnce();
  expect(api.rpc.chain.subscribeNewHeads).not.toHaveBeenCalled();
});

it("shares a relay subscription until the last field unmounts", async () => {
  migrated = true;
  const relay = relayNode(900);
  await act(async () =>
    root.render(
      <>
        <EnactmentBlocks setEnactment={setEnactment} />
        <EnactmentBlocks setEnactment={setEnactment} />
      </>,
    ),
  );
  expect(relay.query).toHaveBeenCalledExactlyOnceWith(expect.any(Function));
  await renderField();
  vi.runOnlyPendingTimers();
  expect(relay.stop).not.toHaveBeenCalled();
  act(() => root.render(null));
  vi.runOnlyPendingTimers();
  expect(relay.stop).toHaveBeenCalledOnce();
});

it("keeps At Block unavailable when relay storage is absent or fails", async () => {
  migrated = true;
  const input = await openAtBlock();
  expect(input.value).toBe("");
  expect(setEnactment).toHaveBeenLastCalledWith();
  vi.spyOn(console, "error").mockImplementationOnce(() => {});
  const relay = relayNode();
  relay.query.mockRejectedValueOnce(new Error("offline"));
  await renderField();
  expect(relay.query).toHaveBeenCalledOnce();
  expect(input.value).toBe("");
  expect(setEnactment).toHaveBeenLastCalledWith();
  expect(api.rpc.chain.subscribeNewHeads).not.toHaveBeenCalled();
});
