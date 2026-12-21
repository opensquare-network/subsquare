// @vitest-environment jsdom
import React from "react";
import { act } from "react-dom/test-utils";
import { createRoot } from "react-dom/client";
import { configureStore } from "@reduxjs/toolkit";
import { Provider } from "react-redux";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import node, { setCurrentNode } from "next-common/store/reducers/nodeSlice";
import getApiProvider from "./providers";
import useNodePreviews from "./useNodePreviews";

vi.mock("next-common/utils/consts/settings", () => ({
  default: () => ({ endpoints: [{ url: "a" }] }),
}));
vi.mock("./providers", () => ({ default: vi.fn() }));

let store, root, send;
function Menu() {
  useNodePreviews();
  return null;
}
async function show(open = true) {
  await act(async () =>
    root.render(
      open ? (
        <Provider store={store}>
          <Menu />
        </Provider>
      ) : null,
    ),
  );
}
const delays = () => store.getState().node.nodes.map((n) => n.delay);
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.useFakeTimers();
  root = createRoot(document.createElement("div"));
  store = configureStore({
    reducer: { node },
    preloadedState: {
      node: {
        currentNode: "a",
        nodes: [{ url: "a", delay: 32 }, { url: "b" }, { url: "b" }],
      },
    },
  });
  send = vi.fn().mockResolvedValue("chain");
  getApiProvider.mockResolvedValue({ isReady: Promise.resolve(), send });
});
afterEach(() => {
  act(() => root.unmount());
  vi.useRealTimers();
  vi.resetAllMocks();
  vi.unstubAllGlobals();
});

it("measures each distinct candidate once and leaves the selected session alone", async () => {
  await show();
  expect(getApiProvider.mock.calls.map(([url]) => url)).toEqual(["b"]);
  expect(send).toHaveBeenCalledExactlyOnceWith("system_chain", []);
  expect(delays()).toEqual([32, 0, 0]);
  expect(getApiProvider.mock.calls[0][1].aborted).toBe(true);
});

it("rejects a late preview after selecting its endpoint", async () => {
  const pending = Promise.withResolvers();
  send.mockReturnValueOnce(pending.promise);
  await show();
  const signal = getApiProvider.mock.calls.find(([url]) => url === "b")[1];
  await act(async () =>
    store.dispatch(setCurrentNode({ url: "b", saveLocalStorage: false })),
  );
  expect(signal.aborted).toBe(true);
  await act(async () => pending.resolve("old"));
  expect(delays()).toEqual([0, undefined, undefined]);
});

it("discards previous preview values on reopen and cancels pending measurements on close", async () => {
  await show();
  await show(false);
  const pending = Promise.withResolvers();
  send.mockReturnValue(pending.promise);
  await show();
  expect(delays()).toEqual([32, undefined, undefined]);
  await show(false);
  await act(async () => pending.resolve("closed"));
  expect(delays()).toEqual([32, undefined, undefined]);
  expect(getApiProvider.mock.calls.at(-1)[1].aborted).toBe(true);
});

it("marks only unreachable candidates unavailable and ignores late results", async () => {
  const pending = Promise.withResolvers();
  send.mockReturnValue(pending.promise);
  await show();
  await act(async () => vi.advanceTimersByTimeAsync(10000));
  expect(delays()).toEqual([32, "error", "error"]);
  await act(async () => pending.resolve("late"));
  expect(delays()).toEqual([32, "error", "error"]);
});
