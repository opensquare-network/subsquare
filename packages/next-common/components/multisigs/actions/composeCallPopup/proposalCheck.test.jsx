// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import ProposeWithExtrinsic from "./proposeWithExtrinsic";
import ProposeWithInputHex from "./proposeWithInputHex";

let root, container, api, address, read, edit, renders;
vi.mock("next-common/context/api", () => ({ useContextApi: () => api }));
vi.mock("next-common/components/popupWithSigner/context", () => ({
  useSignerAccount: () => ({ multisig: { multisigAddress: address } }),
}));
vi.mock("next-common/context/stepContainer", () => ({
  useStepContainer: () => ({}),
}));
vi.mock("next-common/utils/chain", () => ({
  chainApiHash: (hex) => `hash:${hex}`,
}));
vi.mock("next-common/utils/hooks/useCallFromHex", () => ({
  default: (hex) => ({ call: hex ? { toHex: () => hex } : null }),
}));
vi.mock("next-common/components/proposal/callTree", () => ({
  default: () => null,
}));
vi.mock("./callHash", () => ({ default: () => null }));
vi.mock(
  "next-common/components/summary/newProposalButton/previousButton",
  () => ({ default: () => null }),
);
vi.mock(
  "next-common/components/summary/newProposalQuickStart/common/advanceSettings",
  () => ({ default: () => null }),
);
vi.mock("next-common/components/estimatedGas", () => ({ default: () => null }));
vi.mock("next-common/components/styled/errorMessage", () => ({
  default: "div",
}));
vi.mock("next-common/lib/input", () => ({
  default: ({ onChange }) => {
    edit = (value) => onChange({ target: { value } });
    return null;
  },
}));
vi.mock("next-common/components/popup/fields/extrinsicField", () => ({
  ExtrinsicFieldWithLoading: ({ setValue }) => {
    edit = (value, registry = api.registry) =>
      setValue({
        isValid: !!value,
        data: { registry, method: { toHex: () => value } },
      });
    return null;
  },
}));
vi.mock("next-common/components/common/tx/txSubmissionButton", () => ({
  default: (props) => {
    renders.push(props);
    return null;
  },
}));

const none = { isSome: false, isNone: true };
const some = {
  isSome: true,
  isNone: false,
  unwrap: () => ({ when: { toJSON: () => ({ height: 2, index: 1 }) } }),
};
const current = () => renders.at(-1);
async function update(fn) {
  renders = [];
  await act(async () => {
    fn();
  });
}
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  root = createRoot(container);
  read = vi.fn().mockResolvedValue(none);
  address = "Alice";
  api = {
    registry: {},
    query: { multisig: { multisigs: read } },
    tx: (call) => call,
  };
});
afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
});

it("ignores stale extrinsics emitted by the previous registry after reconnect", async () => {
  const registry = api.registry;
  await update(() => root.render(<ProposeWithExtrinsic />));
  await update(() => edit("0x0102"));
  api = { ...api, registry: {} };
  await update(() => root.render(<ProposeWithExtrinsic />));
  await update(() => edit("0x0102", registry));
  expect(current().disabled).toBeTruthy();
  expect(read).toHaveBeenCalledOnce();
});

for (const Form of [ProposeWithInputHex, ProposeWithExtrinsic]) {
  const show = () => update(() => root.render(<Form />));
  it(`${Form.name} only allows a confirmed absent proposal and retries failures`, async () => {
    read.mockRejectedValueOnce(Error("offline"));
    await show();
    expect(read).not.toHaveBeenCalled();
    await update(() => edit("0x0102"));
    expect(read).toHaveBeenCalledWith("Alice", "hash:0x0102");
    expect(current().disabled).toBeTruthy();
    expect(current().getTxFunc()).toBeUndefined();
    const pending = Promise.withResolvers();
    read.mockReturnValueOnce(pending.promise);
    await update(() => container.querySelector("button").click());
    expect(current().disabled).toBeTruthy();
    await update(() => pending.resolve(none));
    expect(current().disabled).toBeFalsy();
    expect(current().getTxFunc()).toBeTruthy();
    read.mockResolvedValueOnce(some);
    await update(() => edit("0x0304"));
    expect(renders.every(({ disabled }) => disabled)).toBe(true);
    expect(current().getTxFunc()).toBeUndefined();
    expect(container.textContent).toMatch(/already|same multisig/i);
  });
  it(`${Form.name} invalidates results across address, connection and hash changes`, async () => {
    await show();
    await update(() => edit("0x0102"));
    const old = Promise.withResolvers();
    read.mockReturnValueOnce(old.promise);
    address = "Bob";
    await show();
    expect(renders[0].disabled).toBeTruthy();
    expect(read).toHaveBeenLastCalledWith("Bob", "hash:0x0102");
    await update(() => edit("0x0304"));
    expect(current().disabled).toBeFalsy();
    await act(async () => old.resolve(some));
    expect(current().disabled).toBeFalsy();
    api = null;
    await show();
    expect(current().disabled).toBeTruthy();
    api = { query: { multisig: { multisigs: read } }, tx: (call) => call };
    address = null;
    await show();
    expect(current().disabled).toBeTruthy();
  });
  it(`${Form.name} blocks missing storage and malformed responses`, async () => {
    api.query = {};
    await show();
    await update(() => edit("0x0102"));
    expect(current().disabled).toBeTruthy();
    expect(container.textContent).toMatch(/retry/i);
    read.mockResolvedValueOnce(undefined);
    api.query.multisig = { multisigs: read };
    await update(() => edit("0x0304"));
    expect(current().disabled).toBeTruthy();
    expect(container.textContent).toMatch(/retry/i);
  });
}
