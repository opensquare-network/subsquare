// @vitest-environment jsdom
import { TypeRegistry } from "@polkadot/types";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import EnactmentBlocks from "./enactmentBlocks";

vi.mock("next-common/context/api", () => ({ useContextApi: () => api }));
vi.mock("next-common/context/chain", () => ({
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
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

async function openAtBlock() {
  await act(async () =>
    root.render(<EnactmentBlocks setEnactment={setEnactment} />),
  );
  expect(setEnactment).toHaveBeenLastCalledWith({ after: 100 });
  act(() => container.querySelector("button").click());
  return container.querySelector("input");
}

it("revalidates the entered block as best advances or rolls back", async () => {
  const input = await openAtBlock();
  expect.soft(input.value).toBe("1500");
  input.value = "600";
  act(() => input.dispatchEvent(new Event("input", { bubbles: true })));
  expect(setEnactment).toHaveBeenLastCalledWith({ at: 600 });
  act(() => publish(601));
  expect(input.value).toBe("600");
  expect(setEnactment).toHaveBeenLastCalledWith();
  act(() => publish(600));
  expect(setEnactment).toHaveBeenLastCalledWith({ at: 600 });

  input.value = "";
  act(() => input.dispatchEvent(new Event("input", { bubbles: true })));
  act(() => publish(602));
  expect(input.value).toBe("");
  expect(setEnactment).toHaveBeenLastCalledWith();
});

it("uses the relay block on migrated chains and skips hub heads", async () => {
  migrated = true;
  api.query = {
    parachainSystem: { lastRelayChainBlockNumber: async () => block(900) },
  };
  await openAtBlock();
  expect(setEnactment).toHaveBeenLastCalledWith({ at: 1900 });
  expect(api.rpc.chain.subscribeNewHeads).not.toHaveBeenCalled();
});
