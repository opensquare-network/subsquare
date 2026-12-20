// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import useBestHeight from "./useBestHeight";

let root, container;
function Height({ api }) {
  return useBestHeight(api) ?? "-";
}
function chain() {
  const stop = vi.fn();
  const subscribeNewHeads = vi.fn().mockResolvedValue(stop);
  return {
    api: { rpc: { chain: { subscribeNewHeads } } },
    subscribeNewHeads,
    stop,
    emit(value) {
      act(() =>
        subscribeNewHeads.mock.calls[0][0]({
          number: { toNumber: () => value },
        }),
      );
    },
  };
}
async function render(api, pair = false) {
  await act(async () =>
    root.render(
      <>
        <Height api={api} />
        {pair && <Height api={api} />}
      </>,
    ),
  );
}
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.useFakeTimers();
  container = document.createElement("div");
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  vi.runOnlyPendingTimers();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("shares one subscription, preserves zero and clears the old height on switch", async () => {
  const first = chain(),
    second = chain();
  await render(first.api, true);
  expect(first.subscribeNewHeads).toHaveBeenCalledOnce();
  first.emit(0);
  expect(container.textContent).toBe("00");
  await render(first.api);
  vi.runOnlyPendingTimers();
  expect(first.stop).not.toHaveBeenCalled();
  await render(second.api);
  expect(container.textContent).toBe("-");
  vi.runOnlyPendingTimers();
  expect(first.stop).toHaveBeenCalledOnce();
  second.emit(7);
  first.emit(9);
  expect(container.textContent).toBe("7");
  await render(null);
  vi.runOnlyPendingTimers();
  expect(second.stop).toHaveBeenCalledOnce();
  expect(container.textContent).toBe("-");
});

it("releases a subscription handle that arrives after the popup closes", async () => {
  const first = chain();
  const pending = Promise.withResolvers();
  first.subscribeNewHeads.mockReturnValueOnce(pending.promise);
  await render(first.api);
  await act(async () => root.render(null));
  vi.runOnlyPendingTimers();
  await act(async () => pending.resolve(first.stop));
  expect(first.stop).toHaveBeenCalledOnce();
});
