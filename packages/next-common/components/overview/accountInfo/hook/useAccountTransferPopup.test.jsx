// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { checkTransferAmount } from "next-common/utils/checkTransferAmount";
import { useAccountTransferPopup } from "./useAccountTransferPopup";

let api, decimals, account, setAddress, setAmount, estimate, submit;
let root, container, popup;

vi.mock("next-common/context/api", () => ({ useContextApi: () => api }));
vi.mock("next-common/context/chain", () => ({
  useChainSettings: () => ({ decimals, symbol: "DOT" }),
}));
vi.mock("next-common/utils/viewfuncs", () => ({}));
vi.mock("next-common/utils/estimateBlocksTimeV2", () => ({}));
vi.mock("next-common/utils/chain", () => ({}));
vi.mock("next-common/hooks/common/useConditionalSubStorage", () => ({}));
vi.mock("next-common/hooks/balance/useSubBalanceInfo", () => ({
  useSubBalanceInfo: () => ({}),
}));
vi.mock("next-common/components/popupWithSigner/context", () => ({
  useSignerAccount: () => ({ realAddress: "sender" }),
}));
vi.mock("next-common/components/popupWithSigner", () => ({
  default: ({ children }) => children,
}));
vi.mock("next-common/components/signerPopup/signerWithBalance", () => ({
  default: () => null,
}));
vi.mock("next-common/components/addressComboWithContacts/field", () => ({
  default: (props) => {
    setAddress = props.setAddress;
    return null;
  },
}));
vi.mock("next-common/components/popup/fields/useTransferAmount", () => ({
  useTransferAmount: (props) => {
    const [value, setValue] = React.useState("");
    setAmount = setValue;
    return {
      value,
      getCheckedValue: () =>
        checkTransferAmount({ ...props, transferAmount: value }),
    };
  },
}));
vi.mock(
  "next-common/components/summary/newProposalQuickStart/common/advanceSettings",
  () => ({
    default: ({ children }) => children,
  }),
);
vi.mock("next-common/components/popup/fields/existentialDepositField", () => ({
  default: () => null,
}));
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
vi.mock("react-redux", () => ({ useDispatch: () => vi.fn() }));
vi.mock("next-common/store/reducers/toastSlice", () => ({}));
vi.mock("@osn/icons/subsquare", () => ({ SystemWarning: () => null }));
vi.mock("next-common/components/setting/styled", () => ({
  WarningMessage: "div",
}));

function balance(free, reserved = 0) {
  return {
    data: {
      free: { toJSON: () => free },
      reserved: { toJSON: () => reserved },
    },
  };
}

const warning = () =>
  container.textContent.includes("less than the existential deposit");
const commits = [];
function Probe() {
  popup = useAccountTransferPopup();
  return (
    <React.Profiler id="popup" onRender={() => commits.push(warning())}>
      {popup.component}
    </React.Profiler>
  );
}

async function change(update) {
  commits.length = 0;
  await act(async () => update());
  return commits[0];
}

const render = () => root.render(<Probe />);
const recipient = (address) => change(() => setAddress(address));
const amount = (value) => change(() => setAmount(value));

beforeEach(async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("React", React);
  container = document.createElement("div");
  root = createRoot(container);
  decimals = 10;
  account = vi.fn().mockResolvedValue(balance(0));
  api = {
    query: { system: { account } },
    consts: { balances: { existentialDeposit: "1000000000" } },
    tx: { balances: { transferKeepAlive: vi.fn() } },
  };
  await change(render);
  await change(popup.showPopup);
  await amount("0.01");
});

afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
});

it("reads once per recipient, even while the first balance is pending", async () => {
  const pending = Promise.withResolvers();
  account.mockReturnValueOnce(pending.promise);
  await recipient("Alice");
  await amount("0.02");
  await amount("0.1");
  await change(() => pending.resolve(balance(0)));
  expect(warning()).toBe(false);
  await recipient("Bob");
  expect(account.mock.calls).toEqual([["Alice"], ["Bob"]]);
});

it("derives the warning immediately at the ED, above it, at zero and after clearing", async () => {
  await recipient("Alice");
  expect(warning()).toBe(true);
  for (const value of ["0.1", "0.1000000001", "0", "0.000", ""]) {
    expect(await amount(value)).toBe(false);
    expect(await amount("0.0999999999")).toBe(true);
  }
  expect(account).toHaveBeenCalledExactlyOnceWith("Alice");
});

it("applies changes in ED or decimals to the current balance without reading again", async () => {
  await recipient("Alice");
  api.consts.balances.existentialDeposit = "0";
  expect(await change(render)).toBe(false);
  api.consts.balances.existentialDeposit = "1000000000";
  expect(await change(render)).toBe(true);
  decimals = 12;
  expect(await change(render)).toBe(false);
  expect(account).toHaveBeenCalledTimes(1);
});

it("hides a previous warning immediately when the recipient changes or is cleared", async () => {
  await recipient("Alice");
  account.mockResolvedValueOnce(balance(0, 1));
  expect(await recipient("Bob")).toBe(false);
  expect(warning()).toBe(false);
  await recipient("Alice");
  expect(warning()).toBe(true);
  expect(await recipient("")).toBe(false);
  expect(account.mock.calls).toEqual([["Alice"], ["Bob"], ["Alice"]]);
});

it("ignores a late zero balance from a previous recipient", async () => {
  const old = Promise.withResolvers();
  account.mockReturnValueOnce(old.promise).mockResolvedValueOnce(balance(1));
  await recipient("Alice");
  await recipient("Bob");
  await change(() => old.resolve(balance(0)));
  expect(warning()).toBe(false);
});

it("ignores a late funded balance from a previous API for the same recipient", async () => {
  const old = Promise.withResolvers();
  account.mockReturnValueOnce(old.promise);
  await recipient("Alice");
  api = { ...api };
  await change(render);
  await change(() => old.resolve(balance(1)));
  expect(warning()).toBe(true);
  expect(account).toHaveBeenCalledTimes(2);
});

it("clears on disconnect and ignores a pending read across disconnection", async () => {
  const connected = api;
  await recipient("Alice");
  api = null;
  expect(await change(render)).toBe(false);
  const old = Promise.withResolvers();
  account.mockReturnValueOnce(old.promise);
  api = connected;
  await change(render);
  api = null;
  await change(render);
  await change(() => old.resolve(balance(0)));
  expect(warning()).toBe(false);
  expect(account).toHaveBeenCalledTimes(2);
});

it("treats a failed read as unknown and recovers on a new API", async () => {
  await recipient("Alice");
  account.mockRejectedValueOnce(new Error("offline"));
  await recipient("Bob");
  expect(warning()).toBe(false);
  await amount("0.02");
  expect(account).toHaveBeenCalledTimes(2);
  api = { ...api };
  await change(render);
  expect(warning()).toBe(true);
});

it("keeps the warning advisory for fee estimation and submission", async () => {
  await recipient("Alice");
  expect(warning()).toBe(true);
  estimate();
  submit();
  expect(api.tx.balances.transferKeepAlive.mock.calls).toEqual([
    ["Alice", "100000000"],
    ["Alice", "100000000"],
  ]);
});
