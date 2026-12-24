// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import SubmissionRefund from "./submissionDepositRefund";
import DecisionRefund from "./decisionDepositRefund";
import Slash from "./submissionDepositSlash";
import SubmissionPopup from "./submissionDepositRefund/popup";
import DecisionPopup from "./decisionDepositRefund/popup";
import SlashPopup from "./submissionDepositSlash/popup";
import useSubReferendumInfo from "next-common/components/myDeposits/referenda/useSubReferendumInfo";

vi.mock("next-common/context/post", () => ({
  useOnchainData: () => ({ referendumIndex: 0 }),
}));
vi.mock("next-common/context/api", () => ({ useContextApi: () => api }));
vi.mock("next-common/components/styled/subLink", () => ({ default: "button" }));
vi.mock("./styled", () => ({ RefundWrapper: "span" }));
vi.mock("next-common/lib/dynamic/popup", () => ({ default: () => () => null }));
vi.mock("next-common/components/popupWithSigner", () => ({
  default: ({ children, ...props }) => {
    params = props;
    return children;
  },
}));
vi.mock("next-common/components/popupWithSigner/context", () => ({
  usePopupParams: () => params,
}));
vi.mock("next-common/components/common/tx/useSigner", () => ({
  default: (origin) => ({ component: <output>{origin}</output> }),
}));
vi.mock("./refund/referendumIndexRow", () => ({
  default: ({ referendumIndex }) => <span>{referendumIndex}</span>,
}));
vi.mock("next-common/components/popup/styled", () => ({
  WarningMessage: ({ children }) => <p>{children}</p>,
}));
vi.mock(
  "next-common/components/summary/newProposalQuickStart/common/advanceSettings",
  () => ({ default: ({ children }) => children }),
);
vi.mock("next-common/components/estimatedGas", () => ({
  default: ({ getTxFunc }) => {
    estimate = getTxFunc;
    return null;
  },
}));
vi.mock("next-common/components/common/tx/txSubmissionButton", () => ({
  default: ({ getTxFunc }) => {
    submit = getTxFunc;
    return null;
  },
}));

let api, root, container, params, estimate, submit;
const deposit = { amount: "10" };

beforeEach(() => {
  vi.stubGlobal("React", React);
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  root = createRoot(container);
  api = { tx: {}, query: {} };
  estimate = submit = null;
});

afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
});

it.each([
  ["approved", "RefundRefund"],
  ["cancelled", "RefundRefund"],
  ["rejected", "RefundSlash"],
  ["timedOut", "RefundSlash"],
  ["killed", "Slashed"],
  ["ongoing", ""],
])("preserves detail actions for %s", async (state, expected) => {
  const callbacks = [];
  api.tx.referenda = { slashSubmissionDeposit: vi.fn() };
  api.query.referenda = {
    referendumInfoFor: async (index, callback) => {
      expect(index).toBe(0);
      callbacks.push(callback);
      return () => {};
    },
  };
  await act(async () =>
    root.render(
      <>
        <SubmissionRefund />
        <DecisionRefund />
        <Slash />
      </>,
    ),
  );
  function publish(info) {
    act(() =>
      callbacks.forEach((notify) =>
        notify({ isSome: true, unwrap: () => ({ toJSON: () => info }) }),
      ),
    );
  }
  publish({ [state]: [1, deposit, deposit] });
  expect(container.textContent).toBe(expected);
  publish({ approved: [1, { amount: "0" }, { amount: "0" }] });
  expect(container.textContent).toBe("");
  publish({ approved: [1, null, null] });
  expect(container.textContent).toBe("RefundedRefunded");
});

it("drops the previous referendum state and ignores its late callback", async () => {
  const callbacks = {};
  api.query.referenda = {
    referendumInfoFor: async (index, callback) => {
      callbacks[index] = callback;
      return () => {};
    },
  };
  function Probe({ index }) {
    const info = useSubReferendumInfo("referenda", index);
    return <output>{info?.approved ? `approved-${index}` : "empty"}</output>;
  }
  await act(async () => root.render(<Probe index={7} />));
  act(() =>
    callbacks[7]({
      isSome: true,
      unwrap: () => ({ toJSON: () => ({ approved: [1, deposit, null] }) }),
    }),
  );
  expect(container.textContent).toBe("approved-7");
  await act(async () => root.render(<Probe index={9} />));
  expect(container.textContent).toBe("empty");
  act(() =>
    callbacks[7]({
      isSome: true,
      unwrap: () => ({ toJSON: () => ({ approved: [1, deposit, null] }) }),
    }),
  );
  expect(container.textContent).toBe("empty");
  act(() => callbacks[9]({ isSome: false }));
  expect(container.textContent).toBe("empty");
});

it.each([
  [SubmissionPopup, "refundSubmissionDeposit"],
  [DecisionPopup, "refundDecisionDeposit"],
  [SlashPopup, "slashSubmissionDeposit"],
])("keeps the signer and estimate aligned with %s", (Popup, method) => {
  for (const [pallet, index] of [
    ["referenda", 0],
    ["fellowshipReferenda", 9],
  ]) {
    const build = vi.fn();
    api.tx[pallet] = { [method]: build };
    act(() => root.render(<Popup pallet={pallet} referendumIndex={index} />));
    expect(container.querySelector("output").textContent).toBe("Origin");
    expect(container.querySelector("span").textContent).toBe(String(index));
    expect(estimate).toBe(submit);
    estimate();
    submit();
    expect(build).toHaveBeenCalledTimes(2);
    expect(build).toHaveBeenNthCalledWith(1, index);
    expect(build).toHaveBeenNthCalledWith(2, index);
  }
});
