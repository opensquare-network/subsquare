// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { BN } from "@polkadot/util";
import { afterEach, beforeEach, it, expect, vi } from "vitest";
import useGasFeeEstimate from "./useGasFeeEstimate";

let root, api, address, renders;
const location = { V4: {} };
vi.mock("next-common/context/api", () => ({ useContextApi: () => api }));
vi.mock("next-common/components/popupWithSigner/context", () => ({
  NATIVE_ASSET_TYPE: "native",
  useSignerAccount: () => ({ realAddress: address }),
}));
vi.mock("next-common/components/popupWithSigner/context/feeAsset", () => ({
  useFeeAssetInfo: () => ({ location }),
}));
const transaction = (fee) => ({
  paymentInfo: vi
    .fn()
    .mockResolvedValue({ partialFee: new BN(fee), weight: 9 }),
});
const current = () => renders.at(-1);
function Probe({ build, asset }) {
  renders.push(useGasFeeEstimate(build, asset));
  return null;
}
async function show(build, asset = "native") {
  renders = [];
  await act(async () => root.render(<Probe build={build} asset={asset} />));
  return renders[0];
}
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  root = createRoot(document.createElement("div"));
  address = "Alice";
  api = {
    call: {
      transactionPaymentApi: {
        queryWeightToFee: vi.fn().mockResolvedValue(3n),
      },
      xcmPaymentApi: {
        queryWeightToAssetFee: vi
          .fn()
          .mockResolvedValue({ isOk: true, asOk: 2n }),
      },
    },
  };
});
afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it("ignores older builds even when revisiting the original builder", async () => {
  const first = Promise.withResolvers(),
    middle = Promise.withResolvers();
  const old = transaction(111),
    latest = transaction(222);
  const build = vi
    .fn()
    .mockReturnValueOnce(first.promise)
    .mockReturnValue(latest);
  await show(build);
  await show(() => middle.promise);
  await show(build);
  await act(async () => {
    first.resolve(old);
    middle.reject(Error("obsolete"));
  });
  expect(old.paymentInfo).not.toHaveBeenCalled();
  expect(current().tx).toBe(latest);
  expect(current().gasFee.toString()).toBe("222");
});
it("clears the estimate while rebuilding and when the builder disappears", async () => {
  await show(() => transaction(1));
  const pending = Promise.withResolvers();
  expect(await show(() => pending.promise)).toMatchObject({
    gasFee: null,
    tx: null,
    isGasFeeLoading: true,
  });
  await act(async () => pending.resolve(transaction(2)));
  expect(current().gasFee.toString()).toBe("2");
  expect(await show(null)).toMatchObject({
    gasFee: null,
    tx: null,
    isGasFeeLoading: false,
  });
});
it("invalidates the transaction on node changes and the estimate on account changes", async () => {
  const first = transaction(1),
    second = transaction(2);
  const build = vi.fn().mockReturnValueOnce(first).mockReturnValue(second);
  await show(build);
  api = {};
  expect((await show(build)).gasFee).toBeNull();
  expect(current().tx).toBe(second);
  address = "Bob";
  expect((await show(build)).gasFee).toBeNull();
  expect(second.paymentInfo).toHaveBeenLastCalledWith("Bob");
  address = null;
  expect(await show(build)).toMatchObject({
    gasFee: null,
    isGasFeeLoading: false,
  });
  api = null;
  address = "Alice";
  await show(build);
  expect(current().tx).toBeNull();
});
it("sums native fees exactly and rounds each converted fee before summing", async () => {
  const txs = [transaction("9007199254740994"), transaction(1)];
  const build = vi.fn(() => txs);
  await show(build);
  expect(current().gasFee.toString()).toBe("9007199254740995");
  expect((await show(build, "asset")).gasFee).toBeNull();
  expect(current().gasFee).toBe((9007199254740994n * 2n) / 3n);
  expect(api.call.xcmPaymentApi.queryWeightToAssetFee).toHaveBeenCalledWith(
    9,
    location,
  );
  expect(build).toHaveBeenCalledOnce();
});
it("stops a superseded conversion before making more asset RPC calls", async () => {
  const pending = Promise.withResolvers();
  api.call.transactionPaymentApi.queryWeightToFee.mockReturnValueOnce(
    pending.promise,
  );
  const build = () => [transaction(10), transaction(20)];
  await show(build, "asset");
  await show(build);
  await act(async () => pending.resolve(2n));
  expect(api.call.xcmPaymentApi.queryWeightToAssetFee).not.toHaveBeenCalled();
  expect(current().gasFee.toString()).toBe("30");
});
it("does not start payment queries for a build that resolves after unmount", async () => {
  const pending = Promise.withResolvers();
  const tx = transaction(1);
  await show(() => pending.promise);
  act(() => root.render(null));
  await act(async () => pending.resolve(tx));
  expect(tx.paymentInfo).not.toHaveBeenCalled();
});
it("drops a delayed payment response after switching builders and preserves zero", async () => {
  const pending = Promise.withResolvers();
  const old = { paymentInfo: () => pending.promise };
  await show(() => old);
  await show(() => transaction(0));
  await act(async () => pending.resolve({ partialFee: new BN(22) }));
  expect(current().gasFee.toString()).toBe("0");
});
it.each([
  () => null,
  () => [],
  () => {
    throw Error("invalid");
  },
  () => ({ paymentInfo: () => Promise.reject(Error("offline")) }),
  () => ({
    paymentInfo: () => {
      throw Error("missing payment API");
    },
  }),
])(
  "settles empty and failed reads without reusing an old fee %#",
  async (build) => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    await show(() => transaction(19));
    await show(build);
    expect(current()).toMatchObject({ gasFee: null, isGasFeeLoading: false });
  },
);
