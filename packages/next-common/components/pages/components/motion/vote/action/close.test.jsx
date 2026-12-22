// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import Close from "./close";
import CloseMotionPopup from "./closeMotionPopup";

let root, container, api, hash, proposalOf, paymentInfo, close, build, voting;
vi.mock("next-common/context/api", () => ({ useContextApi: () => api }));
vi.mock("next-common/context/post", () => ({
  usePost: () => ({ hash, motionIndex: 7 }),
  usePostOnChainData: () => ({ hash, voting }),
}));
vi.mock("next-common/context/collective", () => ({
  useCollectivePallet: () => "council",
}));
vi.mock("next-common/utils/hooks/collectives/useCollectiveMembers", () => ({
  default: () => ({ members: [1, 2, 3], loading: false }),
}));
vi.mock("next-common/hooks/height", () => ({ default: () => 10 }));
vi.mock("next-common/lib/button/secondary", () => ({ default: "button" }));
vi.mock("next-common/lib/dynamic/popup", () => ({
  default: () => (props) => <CloseMotionPopup {...props} />,
}));
vi.mock("next-common/components/simpleTxPopup", () => ({
  default: ({ getTxFunc }) => {
    build = getTxFunc;
    return <output />;
  },
}));
const button = () => container.querySelector("button");
const show = async () => {
  await act(async () => root.render(<Close />));
  await act(async () => vi.advanceTimersByTime(0));
};
beforeEach(() => {
  vi.useFakeTimers();
  build = null;
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  root = createRoot(container);
  hash = "a";
  voting = { end: 1, threshold: 2 };
  proposalOf = vi
    .fn()
    .mockResolvedValue({ isSome: true, unwrap: () => ({ encodedLength: 42 }) });
  paymentInfo = vi.fn().mockResolvedValue({ weight: { toBn: () => 100 } });
  close = vi.fn();
  close.meta = { args: Array(4) };
  api = {
    query: { council: { proposalOf } },
    registry: { createType: () => ({ toBn: () => 0 }) },
    call: { transactionPaymentApi: {} },
    tx: Object.assign(() => ({ paymentInfo }), { council: { close } }),
  };
});
afterEach(() => {
  act(() => root.unmount());
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("only opens a weighted close with the current proposal and invalidates an open popup on change", async () => {
  const pending = Promise.withResolvers();
  paymentInfo.mockReturnValueOnce(pending.promise);
  await show();
  expect(button().disabled).toBe(true);
  await act(async () => pending.resolve({ weight: { toBn: () => 100 } }));
  act(() => button().click());
  await build();
  expect(close).toHaveBeenCalledWith("a", 7, 100, 42);
  hash = "b";
  proposalOf.mockResolvedValueOnce({ isSome: false });
  await show();
  expect(button().disabled).toBe(true);
  expect(container.querySelector("output")).toBeNull();
});

it.each([2, 4])(
  "preserves the %i-argument close that does not require payment info",
  async (count) => {
    close.meta.args = Array(count);
    api.call = {};
    if (count === 4) voting.nays = [1, 2];
    await show();
    act(() => button().click());
    await build();
    expect(close.mock.calls).toEqual([count === 2 ? ["a", 7] : ["a", 7, 0, 0]]);
  },
);

it("never weights an old proposal returned after the new motion", async () => {
  const old = Promise.withResolvers();
  proposalOf.mockReturnValueOnce(old.promise);
  await show();
  hash = "b";
  await show();
  await act(async () =>
    old.resolve({ isSome: true, unwrap: () => ({ encodedLength: 7 }) }),
  );
  await act(async () => vi.advanceTimersByTime(0));
  expect(paymentInfo).toHaveBeenCalledOnce();
  act(() => button().click());
  await build();
  expect(close).toHaveBeenCalledWith("b", 7, 100, 42);
});
