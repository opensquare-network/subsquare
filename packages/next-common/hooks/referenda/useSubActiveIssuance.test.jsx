// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useContextApi } from "next-common/context/api";
import {
  setInactiveIssuance,
  setTotalIssuance,
} from "next-common/store/reducers/chainSlice";
import useSubActiveIssuance from "./useSubActiveIssuance";

vi.mock("next-common/utils/consts/settings", () => ({
  default: () => ({ blockTime: 6000 }),
}));
vi.mock("next-common/utils/constants", () => ({ defaultBlockTime: 6000 }));

const dispatch = vi.fn();
vi.mock("react-redux", () => ({ useDispatch: () => dispatch }));
vi.mock("next-common/context/api", () => ({ useContextApi: vi.fn() }));

const balance = (value) => ({ toString: () => value });
const flushPromises = () =>
  act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });

let root, totalIssuance, inactiveIssuance;

function Probe() {
  useSubActiveIssuance();
  return null;
}

async function render() {
  await act(async () => root.render(<Probe />));
}

function unmount() {
  if (!root) return;
  act(() => root.unmount());
  root = null;
}

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  root = createRoot(document.createElement("div"));
  totalIssuance = vi.fn();
  inactiveIssuance = vi.fn();
  useContextApi.mockReturnValue({
    query: { balances: { totalIssuance, inactiveIssuance } },
  });
});

afterEach(() => {
  unmount();
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

it("subscribes, dispatches updates and unsubscribes on unmount", async () => {
  const stopTotal = vi.fn(),
    stopInactive = vi.fn();
  totalIssuance.mockReturnValue(Promise.resolve(stopTotal));
  inactiveIssuance.mockReturnValue(Promise.resolve(stopInactive));

  await render();
  await flushPromises();
  expect(totalIssuance).toHaveBeenCalledOnce();
  expect(inactiveIssuance).toHaveBeenCalledOnce();

  const onTotal = totalIssuance.mock.calls[0][0];
  const onInactive = inactiveIssuance.mock.calls[0][0];
  act(() => {
    onTotal(balance("100"));
    onInactive(balance("40"));
  });
  expect(dispatch).toHaveBeenCalledWith(setTotalIssuance("100"));
  expect(dispatch).toHaveBeenCalledWith(setInactiveIssuance("40"));

  unmount();
  expect(stopTotal).toHaveBeenCalledOnce();
  expect(stopInactive).toHaveBeenCalledOnce();
});

it("disposes delayed unsubscribe handles and ignores callbacks after unmount", async () => {
  const delayedTotal = Promise.withResolvers(),
    delayedInactive = Promise.withResolvers();
  totalIssuance.mockReturnValue(delayedTotal.promise);
  inactiveIssuance.mockReturnValue(delayedInactive.promise);

  await render();
  const onTotal = totalIssuance.mock.calls[0][0];
  const onInactive = inactiveIssuance.mock.calls[0][0];
  unmount();

  const stopTotal = vi.fn(),
    stopInactive = vi.fn();
  await act(async () => {
    delayedTotal.resolve(stopTotal);
    delayedInactive.resolve(stopInactive);
    await Promise.resolve();
    await Promise.resolve();
  });
  expect(stopTotal).toHaveBeenCalledOnce();
  expect(stopInactive).toHaveBeenCalledOnce();

  onTotal(balance("1"));
  onInactive(balance("2"));
  expect(dispatch).not.toHaveBeenCalled();
});

it("replaces subscriptions when the API changes and ignores old callbacks", async () => {
  const oldStopTotal = vi.fn(),
    oldStopInactive = vi.fn();
  totalIssuance.mockReturnValueOnce(Promise.resolve(oldStopTotal));
  inactiveIssuance.mockReturnValueOnce(Promise.resolve(oldStopInactive));

  await render();
  await flushPromises();
  const oldOnTotal = totalIssuance.mock.calls[0][0];

  const nextTotal = vi.fn(() => Promise.resolve(vi.fn()));
  const nextInactive = vi.fn(() => Promise.resolve(vi.fn()));
  useContextApi.mockReturnValue({
    query: {
      balances: { totalIssuance: nextTotal, inactiveIssuance: nextInactive },
    },
  });
  await render();

  expect(oldStopTotal).toHaveBeenCalledOnce();
  expect(oldStopInactive).toHaveBeenCalledOnce();
  expect(nextTotal).toHaveBeenCalledOnce();
  expect(nextInactive).toHaveBeenCalledOnce();

  dispatch.mockClear();
  oldOnTotal(balance("old"));
  expect(dispatch).not.toHaveBeenCalled();

  act(() => nextTotal.mock.calls[0][0](balance("200")));
  expect(dispatch).toHaveBeenCalledWith(setTotalIssuance("200"));
});

it("logs failed subscriptions without breaking the other one", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  totalIssuance.mockRejectedValue(new Error("offline"));
  const stopInactive = vi.fn();
  inactiveIssuance.mockReturnValue(Promise.resolve(stopInactive));

  await render();
  await flushPromises();
  expect(log).toHaveBeenCalledWith(
    "Failed to subscribe active issuance",
    expect.any(Error),
  );

  act(() => inactiveIssuance.mock.calls[0][0](balance("40")));
  expect(dispatch).toHaveBeenCalledWith(setInactiveIssuance("40"));

  unmount();
  expect(stopInactive).toHaveBeenCalledOnce();
  log.mockRestore();
});

it("does nothing when the balance queries are unavailable", async () => {
  useContextApi.mockReturnValue({ query: {} });
  await render();
  expect(dispatch).not.toHaveBeenCalled();
});
