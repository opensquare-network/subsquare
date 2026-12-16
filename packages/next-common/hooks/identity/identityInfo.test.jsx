// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useIdentityInfoContext } from "next-common/context/people/identityInfoContext";
import usePeopleChainApi from "next-common/context/people/usePeopleChainApi";
import { getChainApi } from "next-common/utils/getChainApi";
import {
  fetchIdentity,
  fetchBountyIdentity,
  getCachedIdentity,
  getCachedBountyIdentity,
} from "next-common/services/identity";
import { useChainAddressIdentityInfo } from "../useIdentityInfo";

vi.mock("next-common/context/chain", () => ({ useChain: vi.fn() }));
vi.mock("next-common/utils/hooks/useRealAddress", () => ({ default: vi.fn() }));
vi.mock("next-common/context/people/identityInfoContext", () => ({
  useIdentityInfoContext: vi.fn(),
}));
vi.mock("next-common/utils/getChainApi", () => ({ getChainApi: vi.fn() }));
vi.mock("next-common/utils/consts/settings", () => ({
  default: (chain) => ({
    identity: `${chain}-identity`,
    endpoints: [{ url: chain }],
  }),
}));
vi.mock("next-common/services/address", () => ({
  encodeAddressToChain: (address, chain) => `${chain}/${address}`,
}));
vi.mock("next-common/services/identity", () => ({
  fetchIdentity: vi.fn(),
  fetchBountyIdentity: vi.fn(),
  getCachedIdentity: vi.fn(),
  getCachedBountyIdentity: vi.fn(),
}));

let root, current;
function Person({ chain = "polkadot", address }) {
  current = useChainAddressIdentityInfo(chain, address, "Alice");
  return null;
}
function Connection({ chain }) {
  current = usePeopleChainApi(chain);
  return null;
}
async function show(component) {
  await act(async () => root.render(component));
}
const verified = { info: { status: "VERIFIED", display: "Bob" } };
const bounty = { info: { isBountyIdentity: true, display: "Bounty-1" } };

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  root = createRoot(document.createElement("div"));
  fetchIdentity.mockResolvedValue(null);
  fetchBountyIdentity.mockResolvedValue(null);
});
afterEach(() => {
  act(() => root.unmount());
  vi.resetAllMocks();
  vi.unstubAllGlobals();
});

it("uses the next chain's cached name immediately and never starts a stale fallback", async () => {
  const first = Promise.withResolvers(),
    second = Promise.withResolvers();
  fetchIdentity
    .mockReturnValueOnce(first.promise)
    .mockReturnValueOnce(second.promise);
  getCachedIdentity.mockReturnValueOnce(verified);
  await show(<Person address="Bob" />);
  expect(current.identity).toBe(verified);
  getCachedBountyIdentity.mockReturnValueOnce(bounty);
  await show(<Person address="Bob" chain="kusama" />);
  expect(current.identity).toBe(bounty);
  expect(fetchIdentity).toHaveBeenLastCalledWith(
    "kusama-identity",
    "kusama-identity/Bob",
  );
  await act(async () => first.resolve(null));
  expect(current.isLoading).toBe(true);
  expect(fetchBountyIdentity).not.toHaveBeenCalled();
  await act(async () => second.resolve(verified));
  expect(current).toEqual({
    identity: verified,
    hasIdentity: true,
    isLoading: false,
  });
});

it("ignores a late bounty fallback after changing the address", async () => {
  const first = Promise.withResolvers();
  fetchBountyIdentity.mockReturnValueOnce(first.promise);
  fetchIdentity
    .mockResolvedValueOnce({ info: { status: "NO_ID" } })
    .mockResolvedValueOnce(verified);
  await show(<Person address="Alice" />);
  expect(fetchBountyIdentity).toHaveBeenCalledExactlyOnceWith(
    "polkadot",
    "Alice",
  );
  await show(<Person address="Bob" />);
  await act(async () => first.resolve(bounty));
  expect(current.identity).toBe(verified);
  await show(<Person />);
  expect(current).toEqual({
    identity: null,
    isLoading: false,
    hasIdentity: false,
  });
});

it("uses a live parent/child name once without modifying shared data and respects removal", async () => {
  const cached = {
    info: { displayParent: "Old", display: "Child", status: "LINKED" },
  };
  fetchIdentity.mockResolvedValue(cached);
  useIdentityInfoContext.mockReturnValue({
    info: { display: null },
    displayName: "Main/Child",
  });
  await show(<Person address="Alice" />);
  expect(current.identity.info).toEqual({
    display: "Main/Child",
    displayParent: null,
    status: "LINKED",
  });
  expect(cached.info.displayParent).toBe("Old");
  useIdentityInfoContext.mockReturnValue({
    info: { display: null },
    displayName: null,
  });
  await show(<Person address="Alice" />);
  expect(current.identity).toBeNull();
  expect(fetchBountyIdentity).toHaveBeenCalledOnce();
});

it("shows a new live name even before the identity service has indexed it", async () => {
  fetchIdentity.mockResolvedValue({ info: { status: "NO_ID" } });
  useIdentityInfoContext.mockReturnValue({ isLoading: true });
  await show(<Person address="Alice" />);
  expect(current.isLoading).toBe(true);
  useIdentityInfoContext.mockReturnValue({ info: { display: "New" } });
  await show(<Person address="Alice" />);
  expect(current.identity.info).toEqual({
    display: "New",
    status: "NOT_VERIFIED",
  });
  expect(fetchBountyIdentity).not.toHaveBeenCalled();
});

it("closes late People connections and releases each owned API once", async () => {
  const first = Promise.withResolvers();
  const old = { disconnect: vi.fn().mockResolvedValue() },
    active = { disconnect: vi.fn().mockResolvedValue() };
  getChainApi.mockReturnValueOnce(first.promise).mockResolvedValueOnce(active);
  await show(<Connection chain="polkadot-people" />);
  await show(<Connection chain="kusama-people" />);
  await show(<Connection chain="kusama-people" />);
  await act(async () => first.resolve(old));
  expect(current).toBe(active);
  expect(old.disconnect).toHaveBeenCalledOnce();
  expect(active.disconnect).not.toHaveBeenCalled();
  await show(<Connection chain={null} />);
  expect(current).toBeNull();
  expect(active.disconnect).toHaveBeenCalledOnce();
  expect(getChainApi).toHaveBeenCalledTimes(2);
});
