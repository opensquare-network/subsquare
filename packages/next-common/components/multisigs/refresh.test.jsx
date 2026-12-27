// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import { afterEach, beforeEach, it, expect, vi } from "vitest";
import multisig, {
  fetchMyMultisigs,
  clearMyMultisigsData,
} from "next-common/store/reducers/multisigSlice";
import fetchList, {
  fetchMultisigsCount as fetchCount,
} from "next-common/services/multisig";
import { useMultisigListFetchFunc } from "./actions/composeCallPopup/fetchMultisigList";
import { useMaybeMultisigCallback } from "../common/tx/useMaybeMultisigCallback";

let root, store, afterSign, afterSubmit, original, address, signer;
vi.mock("next-common/services/multisig", () => ({
  default: vi.fn(),
  fetchMultisigsCount: vi.fn(),
}));
vi.mock("next-common/store/reducers/toastSlice", () => ({
  newErrorToast: () => ({ type: "error" }),
  newSuccessToast: () => ({ type: "success" }),
}));
vi.mock("next-common/context/chain", () => ({ useChain: () => "polkadot" }));
vi.mock("next-common/utils/hooks/useRealAddress", () => ({
  default: () => address,
}));
vi.mock("next-common/components/popupWithSigner/context", () => ({
  useSignerAccount: () => signer,
}));
vi.mock("next-common/utils/consts/settings", () => ({
  default: () => ({ blockTime: 1000 }),
}));
vi.mock("next-common/utils/constants", () => ({ defaultBlockTime: 6000 }));
vi.mock("next-common/utils", () => ({
  sleep: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
}));

function Probe() {
  afterSign = useMultisigListFetchFunc();
  afterSubmit = useMaybeMultisigCallback({ onFinalized: original }).onFinalized;
  return null;
}
const response = {
  result: { data: { multisigs: { total: 1, multisigs: [{}] } } },
};
const create = () => configureStore({ reducer: { multisig } });
const mount = () =>
  act(() =>
    root.render(
      <Provider store={store}>
        <Probe />
      </Provider>,
    ),
  );
const tick = (ms) =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
const invoke = async (fn) =>
  act(async () => {
    fn();
  });
beforeEach(async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.useFakeTimers();
  root = createRoot(document.createElement("div"));
  fetchList.mockResolvedValue(response);
  fetchCount.mockResolvedValue(response);
  original = vi.fn();
  signer = { multisig: {} };
  address = "Alice";
  store = create();
  await store.dispatch(fetchMyMultisigs("polkadot", address, 2));
  fetchList.mockClear();
  mount();
});
afterEach(() => {
  act(() => root.unmount());
  store.dispatch(clearMyMultisigsData());
  vi.useRealTimers();
  vi.resetAllMocks();
  vi.unstubAllGlobals();
});

it("shares one ten-round refresh across both finalization callbacks and survives popup close", async () => {
  await invoke(() => {
    afterSubmit({ multisigOutcome: "executed" });
    afterSign();
  });
  act(() => root.render(null));
  expect(original).toHaveBeenCalledOnce();
  expect(fetchList).toHaveBeenCalledOnce();
  expect(fetchCount).toHaveBeenCalledOnce();
  await tick(15000);
  expect(fetchList).toHaveBeenCalledTimes(10);
  expect(fetchCount).toHaveBeenCalledTimes(10);
  await invoke(afterSign);
  expect(fetchCount).toHaveBeenCalledTimes(11);
});
it("stops on logout, aborts active reads and ignores a delayed finalization", async () => {
  const pending = Promise.withResolvers();
  fetchList.mockReturnValueOnce(pending.promise);
  fetchCount.mockReturnValueOnce(pending.promise);
  const stale = afterSign;
  await invoke(stale);
  const listSignal = fetchList.mock.calls[0][4],
    countSignal = fetchCount.mock.calls[0][2];
  act(() => {
    store.dispatch(clearMyMultisigsData());
  });
  await invoke(stale);
  await act(async () => pending.resolve(response));
  await tick(12000);
  expect(fetchList).toHaveBeenCalledOnce();
  expect(fetchCount).toHaveBeenCalledOnce();
  expect(listSignal.aborted).toBe(true);
  expect(countSignal.aborted).toBe(true);
  expect(store.getState().multisig.owner).toBeNull();
});
it("cannot refresh a new visit to the same signer with an old callback", async () => {
  const old = afterSign;
  await invoke(old);
  for (const who of ["Bob", "Alice"]) {
    address = who;
    await act(async () => {
      await store.dispatch(fetchMyMultisigs("polkadot", who));
    });
    mount();
  }
  fetchList.mockClear();
  fetchCount.mockClear();
  await invoke(old);
  await tick(12000);
  expect(fetchList).not.toHaveBeenCalled();
  expect(fetchCount).not.toHaveBeenCalled();
});
it("follows pagination instead of restoring the page captured by the popup", async () => {
  await invoke(afterSign);
  await act(async () => {
    await store.dispatch(fetchMyMultisigs("polkadot", address, 3, 20));
  });
  await tick(1000);
  expect(fetchList.mock.calls.at(-1).slice(0, 4)).toEqual([
    "polkadot",
    "Alice",
    3,
    20,
  ]);
  expect(store.getState().multisig.myMultisigs.page).toBe(3);
});
it("does not overlap slow reads and resumes after a failed round", async () => {
  const pending = Promise.withResolvers();
  fetchList.mockReturnValueOnce(pending.promise);
  await invoke(afterSign);
  await tick(3000);
  expect(fetchList).toHaveBeenCalledOnce();
  expect(fetchCount).toHaveBeenCalledTimes(4);
  await act(async () => pending.reject(Error("offline")));
  await tick(1000);
  expect(fetchList).toHaveBeenCalledTimes(2);
  expect(store.getState().multisig.listFailed).toBe(false);
});
it("extends the refresh window for a later transaction without starting a parallel loop", async () => {
  await invoke(afterSubmit);
  await tick(5000);
  expect(fetchCount).toHaveBeenCalledTimes(6);
  await invoke(afterSign);
  expect(fetchCount).toHaveBeenCalledTimes(6);
  await tick(15000);
  expect(fetchList).toHaveBeenCalledTimes(15);
  expect(fetchCount).toHaveBeenCalledTimes(15);
});
it("extends a final round that still has a pending response", async () => {
  await invoke(afterSign);
  await tick(8000);
  const pending = Promise.withResolvers();
  fetchList.mockReturnValueOnce(pending.promise);
  await tick(1000);
  await invoke(afterSign);
  await act(async () => pending.resolve(response));
  await tick(10000);
  expect(fetchList).toHaveBeenCalledTimes(19);
  expect(fetchCount).toHaveBeenCalledTimes(19);
});
it("maintains independent refreshes for different stores", async () => {
  const first = store;
  await invoke(afterSign);
  store = create();
  await store.dispatch(fetchMyMultisigs("polkadot", address));
  mount();
  await invoke(afterSign);
  await tick(1000);
  expect(fetchCount).toHaveBeenCalledTimes(4);
  first.dispatch(clearMyMultisigsData());
  await tick(1000);
  expect(fetchCount).toHaveBeenCalledTimes(5);
});
it("keeps ordinary transaction finalization unchanged", async () => {
  signer = {};
  mount();
  await invoke(afterSubmit);
  expect(original).toHaveBeenCalledOnce();
  expect(fetchList).not.toHaveBeenCalled();
  expect(fetchCount).not.toHaveBeenCalled();
});
