// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { encodeAddress } from "@polkadot/util-crypto";
import ImportMultisigContent from "./content";
import ImportSubmit from "./importSubmit";

let root, container, address, chain, accounts, pages, history;
const sign = vi.fn();
const post = vi.fn();
const first = {
  address: encodeAddress(new Uint8Array(32).fill(1), 0),
  name: "One",
  threshold: 2,
  signatories: [],
};
const second = {
  ...first,
  address: encodeAddress(new Uint8Array(32).fill(2), 0),
  name: "Two",
};
const alternate = encodeAddress(first.address, 42);
vi.mock("next-common/context/chain", () => ({
  useChain: () => chain,
  useChainSettings: () => ({ ss58Format: 0 }),
}));
vi.mock("next-common/context/user", () => ({
  useUser: () => ({ proxyAddress: address }),
}));
vi.mock("next-common/context/connectedAccount", () => ({
  useConnectedAccount: () => ({ address: "alice", wallet: "wallet" }),
}));
vi.mock("next-common/hooks/useSignMessage", () => ({
  useSignMessage: () => sign,
}));
vi.mock("next-common/sima/actions/common", () => ({
  getRealField: (real) => real,
}));
vi.mock("next-common/services/nextApi", () => ({
  backendApi: { post: (...args) => post(...args) },
}));
vi.mock("react-redux", () => ({ useDispatch: () => vi.fn() }));
vi.mock("next-common/store/reducers/toastSlice", () => ({
  newSuccessToast: vi.fn(),
  newErrorToast: vi.fn(),
}));
vi.mock("next-common/hooks/multisig/useExplorerMultisigHistory", () => ({
  default: (_, __, page) => ({ items: pages[page], total: 11, ...history }),
}));
vi.mock("../multisigs/context/multisigAccountsContext", () => ({
  useMultisigAccounts: () => accounts,
}));
vi.mock("next-common/utils/address", () => ({
  normalizeAddress: (value) => encodeAddress(value, 0),
}));
vi.mock("next-common/utils", () => ({ cn: () => "" }));
vi.mock("../multisigs/styled", () => ({
  MultisigAccount: ({ multisig }) => <span>{multisig.address}</span>,
}));
vi.mock("../user", () => ({ AddressUser: () => null }));
vi.mock("../styled/layout/divider", () => ({ default: () => null }));
vi.mock("../radioOptionGroup/radioButton", () => ({
  default: ({ checked }) => <input type="radio" readOnly checked={checked} />,
}));
vi.mock("../pagination", () => ({
  default: ({ page, onPageChange }) => (
    <button onClick={(e) => onPageChange(e, 3 - page)}>Page {page}</button>
  ),
}));
vi.mock("../loading", () => ({ default: () => "Loading" }));
vi.mock("../popup/fields/textInputField", () => ({
  default: ({ text }) => <span>{text}</span>,
}));
vi.mock("../popup/styled", () => ({ Label: "div" }));
vi.mock("../styled/fieldTooltipTitle", () => ({
  FieldTooltipTitle: () => null,
}));
vi.mock("../createMultisig/styled", () => ({
  ERROR_MESSAGE: {},
  MultisigErrorMessage: "div",
}));
vi.mock("@osn/icons/subsquare", () => ({
  ArrowLineLeft: () => null,
  SystemLoading: () => null,
  SystemEmptyBox: () => null,
}));

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("React", React);
  container = document.body.appendChild(document.createElement("div"));
  root = createRoot(container);
  address = "proxy";
  chain = "polkadot";
  accounts = { multisigs: [] };
  pages = { 1: [first], 2: [second] };
  history = {};
  sign.mockReset().mockResolvedValue("signature");
  post.mockReset().mockResolvedValue({});
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});
const show = () => act(() => root.render(<ImportMultisigContent />));
const button = (name) =>
  [...container.querySelectorAll("button")].find(
    (node) => node.textContent.trim() === name,
  );
const click = (name) => act(() => button(name).click());
const select = () => act(() => container.querySelector("header").click());

it("clears selection across pages and keeps it on Previous without submitting", () => {
  show();
  select();
  click("Page 1");
  expect(button("Continue").disabled).toBe(true);
  select();
  click("Continue");
  click("Previous");
  expect(sign).not.toHaveBeenCalled();
  expect(button("Page 2")).toBeTruthy();
  expect(container.querySelector("input").checked).toBe(true);
});

it.each(["account", "chain"])(
  "resets the form and page on a %s switch",
  (kind) => {
    show();
    click("Page 1");
    select();
    click("Continue");
    if (kind === "account") address = "bob";
    else chain = "kusama";
    show();
    expect(button("Page 1")).toBeTruthy();
    expect(button("Continue").disabled).toBe(true);
  },
);

it("drops missing selections and blocks accounts imported under another prefix", () => {
  show();
  select();
  pages[1] = [second];
  show();
  expect(button("Continue").disabled).toBe(true);
  pages[1] = [first];
  show();
  expect(button("Continue").disabled).toBe(true);
  select();
  click("Continue");
  accounts.multisigs = [{ multisigAddress: alternate }];
  show();
  expect(button("Import")).toBeUndefined();
  select();
  expect(button("Continue").disabled).toBe(true);
});

it("displays the chain prefix but signs and posts the original explorer data", async () => {
  const raw = { ...first, address: alternate };
  pages[1] = [raw];
  show();
  expect(container.textContent).toContain(first.address);
  select();
  click("Continue");
  await act(async () => button("Import").click());
  const entity = {
    action: "add-multisig",
    ...raw,
    timestamp: expect.any(Number),
    real: address,
  };
  expect(JSON.parse(sign.mock.calls[0][0])).toEqual(entity);
  expect(sign).toHaveBeenCalledWith(
    JSON.stringify(post.mock.calls[0][1].entity),
    "alice",
    "wallet",
  );
  expect(post).toHaveBeenCalledWith("users/proxy/multisigs", {
    entity,
    address: "alice",
    signature: "signature",
    signerWallet: "wallet",
  });
});

it("does not post a pending signature after the imported list changes", async () => {
  const pending = Promise.withResolvers();
  sign.mockReturnValue(pending.promise);
  show();
  select();
  click("Continue");
  click("Import");
  expect(sign).toHaveBeenCalledOnce();
  accounts.multisigs = [{ multisigAddress: first.address }];
  show();
  await act(async () => pending.resolve("signature"));
  expect(post).not.toHaveBeenCalled();
});

it("does not allow selection while imported accounts are loading", () => {
  accounts.isLoading = true;
  show();
  expect(container.querySelector("header")).toBeNull();
});

it("renders no form without a selected record", () => {
  act(() => root.render(<ImportSubmit />));
  expect(container.querySelector("form")).toBeNull();
});

it.each(["history", "accounts"])(
  "offers retry instead of an empty or selectable list for failed %s",
  (source) => {
    const retry = vi.fn();
    if (source === "history")
      history = { error: Error("offline"), items: [], retry };
    else accounts = { failed: true, refresh: retry };
    show();
    expect(container.textContent).not.toContain("No multisig found");
    expect(container.querySelector("header")).toBeNull();
    click("Retry");
    expect(retry).toHaveBeenCalledOnce();
  },
);
