// @vitest-environment jsdom
import React from "react";
import { act } from "react-dom/test-utils";
import { createRoot } from "react-dom/client";
import { configureStore } from "@reduxjs/toolkit";
import { Provider } from "react-redux";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import ApiProvider from "next-common/context/api";
import { getOriginApi } from "next-common/services/chain/api";
import node, { rpcFailed } from "next-common/store/reducers/nodeSlice";
import storage from "next-common/utils/safeLocalStorage";
import NodeSwitch from "./nodeSwitch";
import NodeConnectionAlert from "./nodeConnectionAlert";

vi.mock("next-common/context/chain", () => ({
  useChain: () => "polkadot-people",
  useChainSettings: () => ({}),
}));
vi.mock("next-common/context/windowSize", () => ({
  useWindowSizeContext: () => ({ width: 1200 }),
}));
vi.mock("next-common/utils/consts/settings", () => ({
  default: () => ({ endpoints: [{ url: "a" }] }),
}));
vi.mock("next-common/services/chain/api", () => ({ getOriginApi: vi.fn() }));
vi.mock("next-common/services/chain/apis/useNodePreviews", () => ({
  default: vi.fn(),
}));
vi.mock("next-common/lib/dynamic/clientOnly", async () => {
  const { default: Options } = await import("./nodeOptions");
  return { default: () => Options };
});
vi.mock("next-common/utils", () => ({
  cn: (...args) => args.filter(Boolean).join(" "),
}));
vi.mock("../icons/caret", () => ({ default: () => null }));
vi.mock("./nodeSignalIcon", () => ({ default: () => null }));
vi.mock("@osn/icons/subsquare", () => ({ SystemCheck: () => "✓" }));

let container, root, store;
const find = (selector) => container.querySelector(selector);
const click = (selector) => act(async () => find(selector).click());
const trigger = "[aria-expanded]";
const toggle = "[role=switch]";

beforeEach(async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("React", React);
  // Simulate blocked storage so selecting a node must work without a reload.
  vi.spyOn(storage, "setItem").mockReturnValue(false);
  getOriginApi.mockImplementation(async (_, url) => ({ url }));
  store = configureStore({
    reducer: { node },
    preloadedState: {
      node: {
        chain: "polkadot-people",
        currentNode: "a",
        nodes: [
          { name: "Parity", url: "a", delay: 52 },
          { name: "Dwellir", url: "b", delay: 120 },
        ],
      },
    },
  });
  container = document.createElement("div");
  root = createRoot(container);
  await act(async () =>
    root.render(
      <Provider store={store}>
        <ApiProvider>
          <NodeSwitch small />
          <NodeConnectionAlert />
        </ApiProvider>
      </Provider>,
    ),
  );
  await click(trigger);
});

afterEach(() => {
  act(() => root.unmount());
  vi.restoreAllMocks();
  vi.resetAllMocks();
  vi.unstubAllGlobals();
});

it("shows the active node and latency above the switch, including after failover", async () => {
  expect(find(toggle).getAttribute("aria-checked")).toBe("true");
  expect(find(toggle).previousElementSibling.textContent).toContain(
    "Parity52 ms✓",
  );
  const pending = Promise.withResolvers();
  getOriginApi.mockReturnValueOnce(pending.promise);
  await click("[title=b]");
  await click(trigger);
  expect(find(toggle).getAttribute("aria-checked")).toBe("true");
  expect(find("[title=b]").textContent).toContain("Connecting");
  expect(find("[aria-current]")).toBeNull();
  await act(async () => pending.resolve({ url: "b" }));
  expect(find("[aria-current]").textContent).toContain("Dwellir120 ms✓");
  await act(async () => store.dispatch(rpcFailed({ url: "b", attempt: 1 })));
  expect(find("[aria-current]").title).toBe("a");
  expect(find(trigger).title).toContain("Parity (Connected)");
});

it("keeps the switch off after selecting a node and offers both recovery actions", async () => {
  await click(toggle);
  await click("[title=b]");
  await click(trigger);
  expect(find(toggle).getAttribute("aria-checked")).toBe("false");
  await act(async () => store.dispatch(rpcFailed({ url: "b", attempt: 1 })));
  expect(find("[aria-current]")).toBeNull();
  expect(find("[role=alert]").textContent).toContain(
    "Unable to connect to Dwellir",
  );
  await click("[role=alert] button");
  expect(find("[aria-current]").title).toBe("b");
  await act(async () => store.dispatch(rpcFailed({ url: "b", attempt: 2 })));
  await click("[role=alert] button:last-child");
  expect(find(toggle).getAttribute("aria-checked")).toBe("true");
  expect(find("[aria-current]").title).toBe("a");
  expect(find("[role=alert]")).toBeNull();
});
