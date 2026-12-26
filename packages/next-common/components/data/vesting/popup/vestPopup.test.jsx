// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createSendTxEventHandler } from "next-common/utils/sendTransaction/sendSubstrateTx";
import ProfileVesting from "next-common/components/profile/vesting";
import VestPopup from "./vestPopup";

let root, container, profile, account, tx;
const close = vi.fn();
const toast = vi.fn();
const vesting = { vest: vi.fn(), vestOther: vi.fn() };

vi.mock("next-common/components/profile/useProfileAddress", () => ({
  default: () => profile.address,
}));
vi.mock("next-common/components/profile/vesting/context", () => ({
  ProfileVestingProvider: ({ children }) => children,
  useProfileVestingContext: () => ({ update: profile.update }),
}));
vi.mock("next-common/components/profile/vesting/summary", () => ({
  default: () => null,
}));
vi.mock("next-common/components/profile/vesting/shchedules", () => ({
  default: () => null,
}));
vi.mock("next-common/lib/dynamic/popup", () => ({
  default: () => (props) => <VestPopup {...props} />,
}));
vi.mock("../context/vestPopupContext", () => ({
  VestPopupProvider: ({ children }) => children,
  useVestPopup: () => ({
    visible: true,
    account,
    unlockable: "10",
    hideVestPopup: close,
  }),
}));
vi.mock("next-common/components/popupWithSigner", () => ({
  default: ({ children }) => children,
}));
vi.mock("next-common/components/popupWithSigner/context", () => ({
  usePopupParams: () => ({ onClose: close }),
}));
vi.mock("next-common/components/common/tx/txSubmissionButton", () => ({
  default: (props) => {
    tx = props;
    return null;
  },
}));
vi.mock("react-redux", () => ({ useDispatch: () => toast }));
vi.mock("next-common/store/reducers/toastSlice", () => ({
  newSuccessToast: (message) => message,
}));
vi.mock("next-common/context/api", () => ({
  useContextApi: () => ({ tx: { vesting } }),
}));
vi.mock("next-common/context/chain", () => ({ useChainSettings: () => ({}) }));
vi.mock("next-common/utils/hooks/useRealAddress", () => ({
  default: () => "alice",
}));
vi.mock("next-common/utils", () => ({
  isSameAddress: (a, b) => a === b,
  toPrecision: (value) => value,
}));
vi.mock("next-common/lib/button/secondary", () => ({ default: "button" }));
vi.mock("next-common/components/signerPopup/signerWithBalance", () => ({
  default: () => null,
}));
vi.mock("next-common/components/summary/layout/layout", () => ({
  default: () => null,
}));
vi.mock("next-common/components/summary/layout/item", () => ({
  default: () => null,
}));
vi.mock("next-common/components/valueDisplay", () => ({ default: () => null }));
vi.mock("next-common/components/user/addressUser", () => ({
  default: () => null,
}));
vi.mock(
  "next-common/components/summary/newProposalQuickStart/common/advanceSettings",
  () => ({ default: () => null }),
);
vi.mock("next-common/components/estimatedGas", () => ({ default: () => null }));

function render(ui) {
  act(() => root.render(ui));
}

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  root = createRoot(container);
  account = "alice";
  profile = { address: account, update: vi.fn() };
});

afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

const successEvents = [
  { event: { section: "system", method: "ExtrinsicSuccess" } },
];
const included = {
  events: successEvents,
  status: { isInBlock: true, asInBlock: "block" },
};

it.each(["alice", "bob"])(
  "refreshes %s only on successful inclusion after auto-close",
  (address) => {
    account = address;
    profile.address = address;
    render(<ProfileVesting />);
    tx.getTxFunc();
    if (address === "alice") {
      expect(vesting.vest).toHaveBeenCalledOnce();
    } else {
      expect(vesting.vestOther).toHaveBeenCalledWith(address);
    }
    const notify = createSendTxEventHandler(tx);
    expect(tx.autoClose).not.toBe(false);
    tx.onSubmitted?.();
    render(null);
    expect(profile.update).not.toHaveBeenCalled();
    notify(included);
    expect(profile.update).toHaveBeenCalledWith();
    notify({ events: successEvents, status: { isFinalized: true } });
    expect(profile.update).toHaveBeenCalledOnce();
    expect(toast).toHaveBeenCalledWith("Vest successfully");
    expect(close).toHaveBeenCalledOnce();
  },
);

it("does not attach a different profile's refresh to an open popup", () => {
  render(<ProfileVesting />);
  const original = profile.update;
  profile = { address: "bob", update: vi.fn() };
  render(<ProfileVesting />);
  createSendTxEventHandler(tx)(included);
  expect(original).not.toHaveBeenCalled();
  expect(profile.update).not.toHaveBeenCalled();
});

it("keeps the submitting visit's callback through a profile change and return", () => {
  render(<ProfileVesting />);
  const original = profile.update;
  const notify = createSendTxEventHandler(tx);
  render(null);
  const bob = { address: "bob", update: vi.fn() };
  for (const visit of [bob, { address: "alice", update: vi.fn() }]) {
    profile = visit;
    account = visit.address;
    render(<ProfileVesting />);
  }
  notify(included);
  expect(original).toHaveBeenCalledOnce();
  expect(bob.update).not.toHaveBeenCalled();
  expect(profile.update).not.toHaveBeenCalled();
});

it("does not refresh or report success on extrinsic failure", () => {
  render(<ProfileVesting />);
  const onError = vi.fn();
  createSendTxEventHandler({ ...tx, onError })({
    ...included,
    events: [
      {
        event: {
          section: "system",
          method: "ExtrinsicFailed",
          data: [{ type: "Failed" }],
        },
      },
    ],
  });
  expect(onError).toHaveBeenCalledOnce();
  expect(profile.update).not.toHaveBeenCalled();
  expect(toast).not.toHaveBeenCalled();
});

it("closes without refreshing on cancel", () => {
  render(<ProfileVesting />);
  act(() => container.querySelector("button").click());
  expect(close).toHaveBeenCalledOnce();
  expect(profile.update).not.toHaveBeenCalled();
  expect(toast).not.toHaveBeenCalled();
});

it("supports the subscription-backed explorer without a refresh callback", () => {
  render(<VestPopup onClose={close} />);
  createSendTxEventHandler(tx)(included);
  expect(toast).toHaveBeenCalledWith("Vest successfully");
  expect(close).toHaveBeenCalledOnce();
});
