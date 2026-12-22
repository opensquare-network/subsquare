// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { encodeAddress } from "@polkadot/util-crypto";
import { u8aToHex } from "@polkadot/util";
import SignSubmitPopup from "./popup";

let api,
  container,
  root,
  address,
  button,
  preview,
  estimate,
  edit,
  select,
  change,
  read,
  asMulti;
const account = (n, prefix = 0) =>
  encodeAddress(new Uint8Array(32).fill(n), prefix);
const multisig = {
  callHex: "0x0102",
  callHash: "hash:0x0102",
  threshold: 2,
  signatories: [account(3), account(1), account(2)],
  when: { height: 10, index: 2 },
};
const manual = { ...multisig, callHex: null };
vi.mock("next-common/context/api", () => ({ useContextApi: () => api }));
vi.mock("next-common/context/chain", () => ({
  useChainSettings: () => ({ ss58Format: 0 }),
}));
vi.mock("next-common/utils/hooks/useRealAddress", () => ({
  default: () => address,
}));
vi.mock("next-common/utils", () => import("next-common/utils/isSameAddress"));
vi.mock("next-common/utils/chain", () => ({
  chainApiHash: (hex) => `hash:${hex}`,
}));
vi.mock("next-common/components/popupWithSigner/signerPopupWrapper", () => ({
  default: ({ children }) => children,
}));
vi.mock("next-common/components/signerPopup/signerWithBalance", () => ({
  default: () => null,
}));
vi.mock("next-common/components/popup/wrapper/Popup", () => ({
  default: ({ children }) => children,
}));
vi.mock("next-common/components/common/tx/txSubmissionButton", () => ({
  default: (props) => {
    button = props;
    return null;
  },
}));
vi.mock("next-common/components/estimatedGas", () => ({
  default: (props) => {
    estimate = props;
    return null;
  },
}));
vi.mock(
  "next-common/components/summary/newProposalQuickStart/common/advanceSettings",
  () => ({ default: ({ children }) => children }),
);
vi.mock("next-common/components/styled/containers/greyPanel", () => ({
  GreyPanel: "div",
}));
vi.mock("../../actions/composeCallPopup/fetchMultisigList", () => ({
  useMultisigListFetchFunc: () => vi.fn(),
}));
vi.mock("../../actions/composeCallPopup/callHash", () => ({
  default: () => null,
}));
vi.mock("next-common/components/proposal/callTree", () => ({
  default: ({ call }) => {
    preview = call;
    return null;
  },
}));
vi.mock("next-common/lib/input", () => ({
  default: ({ onChange }) => {
    edit = (value) => onChange({ target: { value } });
    return null;
  },
}));
vi.mock("next-common/components/tab", () => ({
  default: ({ setSelectedTabId }) => {
    select = setSelectedTabId;
    return null;
  },
}));
vi.mock("next-common/components/popup/fields/extrinsicField", () => ({
  ExtrinsicFieldWithLoading: ({ setValue }) => {
    change = setValue;
    return null;
  },
}));

function connection() {
  const registry = {
    createType: vi.fn((type, bytes) =>
      type === "Weight"
        ? { toBn: () => 0 }
        : { toHex: () => u8aToHex(bytes), encodedLength: bytes.length },
    ),
    hash: (hex) => ({ toHex: () => `hash:${hex}` }),
  };
  return {
    registry,
    call: { transactionPaymentApi: {} },
    createType: vi.fn((_, value) => value),
    tx: Object.assign(
      vi.fn(() => ({ paymentInfo: read })),
      { multisig: { asMulti } },
    ),
  };
}
const show = (item = multisig) =>
  act(async () => root.render(<SignSubmitPopup multisig={item} />));
function blocked() {
  expect(button.disabled).toBeTruthy();
  expect(button.getTxFunc()).toBeUndefined();
  expect(estimate.getTxFunc()).toBeUndefined();
}
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  root = createRoot(container);
  address = account(1, 42);
  preview = null;
  read = vi.fn().mockResolvedValue({ weight: { toBn: () => 111 } });
  asMulti = vi.fn(() => "tx");
  api = connection();
});
afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
});

it("decodes once and shares a single call between preview, weight, fee and execution", async () => {
  await show();
  expect(button.disabled).toBeFalsy();
  expect(
    api.registry.createType.mock.calls.filter(([type]) => type === "Call"),
  ).toHaveLength(1);
  expect(api.tx.mock.calls[0][0]).toBe(preview);
  expect(estimate.getTxFunc).toBe(button.getTxFunc);
  expect(button.getTxFunc()).toBe("tx");
  expect(asMulti).toHaveBeenCalledExactlyOnceWith(
    2,
    [account(2), account(3)],
    multisig.when,
    preview,
    111,
  );
  expect(api.createType).toHaveBeenCalledWith("Timepoint", multisig.when);
});
it.each([{ callHex: "0xffff" }, { callHex: "0x1" }, { callHash: null }])(
  "refuses invalid or unverified stored calls %#",
  async (overrides) => {
    await show({ ...multisig, ...overrides });
    blocked();
    expect(read).not.toHaveBeenCalled();
  },
);
it("clears the stored call when moving to manual input, validates its hash and clears the field", async () => {
  await show();
  await show(manual);
  blocked();
  await act(async () => edit("0x0102"));
  expect(button.disabled).toBeFalsy();
  await act(async () => edit("0x0304"));
  blocked();
  await act(async () => edit(""));
  blocked();
});
it("validates the current editor value immediately and drops invalid edits", async () => {
  await show(manual);
  await act(async () => select("set"));
  const data = { method: { toHex: () => "0x0102" }, registry: api.registry };
  await act(async () => change({ isValid: true, data }));
  expect(button.disabled).toBeFalsy();
  button.getTxFunc();
  expect(asMulti.mock.calls[0][3]).toBe(data);
  await act(async () => change({ isValid: false }));
  blocked();
  await act(async () =>
    change({
      isValid: true,
      data: { ...data, method: { toHex: () => "0x1111" } },
    }),
  );
  blocked();
  await act(async () => select("input"));
  blocked();
});
it("blocks failed payment reads until a retry succeeds and clears on disconnect", async () => {
  read.mockRejectedValueOnce(Error("offline"));
  await show();
  blocked();
  await act(async () => container.querySelector("button").click());
  expect(button.disabled).toBeFalsy();
  api = null;
  await show();
  blocked();
  api = connection();
  await show();
  expect(button.disabled).toBeFalsy();
  address = null;
  await show();
  blocked();
  address = account(4);
  await show();
  blocked();
});

it("rejects editor data from a previous registry even when its hash matches", async () => {
  await show(manual);
  await act(async () => select("set"));
  const data = { method: { toHex: () => "0x0102" }, registry: api.registry };
  await act(async () => change({ isValid: true, data }));
  expect(button.disabled).toBeFalsy();
  api = connection();
  await show(manual);
  blocked();
  await act(async () => change({ isValid: true, data }));
  blocked();
});
