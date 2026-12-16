// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { stringToHex } from "@polkadot/util";
import { useFetchIdentity } from "./useFetchIdentity";
import useSubMyIdentityInfo from "../people/useSubMyIdentityInfo";
import useSubIdentities from "./useSubIdentities";
import useSubIdentityDisplay from "../useSubIdentityDisplay";
import useSubStorage from "../common/useSubStorage";
import { useContextApi } from "next-common/context/api";
import useRealAddress from "next-common/utils/hooks/useRealAddress";

vi.mock("next-common/context/api", () => ({ useContextApi: vi.fn() }));
vi.mock("next-common/utils/hooks/useRealAddress", () => ({ default: vi.fn() }));
vi.mock("../common/useSubStorage", () => ({ default: vi.fn() }));

const none = { isNone: true, isSome: false };
function direct(display) {
  const info = Object.fromEntries(
    [
      "display",
      "legal",
      "email",
      "matrix",
      "web",
      "twitter",
      "github",
      "discord",
      "image",
    ].map((field) => [
      field,
      { raw: field === "display" ? stringToHex(display) : "0x" },
    ]),
  );
  const registration = {
    toJSON: () => ({ info }),
    judgements: { toHuman: () => [["0", { FeePaid: "1 DOT" }]] },
  };
  return { isSome: true, isNone: false, unwrap: () => registration };
}
function linked(parent, name) {
  const pair = [
    { toJSON: () => parent },
    { isRaw: true, asRaw: { toHuman: () => name } },
  ];
  return { isSome: true, unwrap: () => pair };
}
let root, api, identityOf, superOf, current;
function Profile({ api, address }) {
  current = useFetchIdentity(api, address);
  return null;
}
function Mine() {
  current = useSubMyIdentityInfo();
  return null;
}
function Children({ address }) {
  current = useSubIdentities(api, address);
  return null;
}
function Deposit({ address }) {
  current = useSubIdentityDisplay(address);
  return null;
}
async function show(address, profile = false, node = api) {
  useRealAddress.mockReturnValue(address);
  useContextApi.mockReturnValue(node);
  await act(async () =>
    root.render(profile ? <Profile api={node} address={address} /> : <Mine />),
  );
}
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  root = createRoot(document.createElement("div"));
  identityOf = vi.fn().mockResolvedValue(none);
  superOf = vi.fn().mockResolvedValue(none);
  api = { query: { identity: { identityOf, superOf } } };
  useSubStorage.mockReturnValue({ loading: true });
});
afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
  vi.resetAllMocks();
  vi.restoreAllMocks();
});

it("waits for storage before querying and derives a direct name and judgements from the update", async () => {
  await show("Alice");
  expect(identityOf).not.toHaveBeenCalled();
  expect(superOf).not.toHaveBeenCalled();
  useSubStorage.mockReturnValue({ loading: false, result: direct("Live") });
  await show("Alice");
  expect(current.displayName).toBe("Live");
  expect(current.judgements).toEqual([
    { index: "0", status: "FeePaid", fee: "1 DOT" },
  ]);
  expect(current.isLoading).toBe(false);
  expect(identityOf).not.toHaveBeenCalled();
});

it("ignores a late fallback after a newer live identity arrives", async () => {
  const old = Promise.withResolvers();
  identityOf.mockReturnValueOnce(old.promise);
  useSubStorage.mockReturnValue({ loading: false, result: none });
  await show("Alice");
  expect(identityOf).toHaveBeenCalledExactlyOnceWith("Alice");
  useSubStorage.mockReturnValue({ loading: false, result: direct("Current") });
  await show("Alice");
  await act(async () => old.resolve(direct("Old")));
  expect(current.displayName).toBe("Current");
  expect(current.isLoading).toBe(false);
});

it("does not carry a parent name over to a different or disconnected account", async () => {
  useSubStorage.mockReturnValue({ loading: false, result: none });
  identityOf.mockImplementation(async (address) =>
    address === "Parent" ? direct("Main") : none,
  );
  superOf.mockResolvedValueOnce(linked("Parent", "Child"));
  await show("Alice");
  expect(current.displayName).toBe("Main/Child");
  await show("Bob");
  expect(current.displayName).toBeNull();
  await show(undefined);
  expect(current.displayName).toBeNull();
  expect(current.judgements).toEqual([]);
});

it("discards a delayed profile response after switching addresses", async () => {
  const old = Promise.withResolvers();
  identityOf
    .mockReturnValueOnce(old.promise)
    .mockResolvedValueOnce(direct("New"));
  await show("Alice", true);
  await show("Bob", true);
  await act(async () => old.resolve(direct("Old")));
  expect(current.info.display).toBe("New");
  expect(current.isLoading).toBe(false);
  await show("Bob", true, null);
  expect(current.info.display).toBeNull();
  expect(current.isLoading).toBe(true);
});

it("reads a profile once and checks the parent only for a missing direct registration", async () => {
  identityOf.mockResolvedValueOnce(direct("Alice"));
  await show("Alice", true);
  expect(current.type).toBe("direct");
  expect(identityOf).toHaveBeenCalledOnce();
  expect(superOf).not.toHaveBeenCalled();
  superOf.mockResolvedValueOnce(linked("Alice", "Child"));
  await show("Bob", true);
  expect(current).toMatchObject({
    type: "sub",
    parent: "Alice",
    subName: "Child",
    isLoading: false,
  });
  expect(identityOf).toHaveBeenCalledTimes(2);
  expect(superOf).toHaveBeenCalledExactlyOnceWith("Bob");
});

it("ignores a late parent lookup when the same address moves to another API", async () => {
  const old = Promise.withResolvers();
  useSubStorage.mockReturnValue({ loading: false, result: none });
  superOf.mockReturnValueOnce(old.promise);
  await show("Alice");
  expect(current.isLoading).toBe(true);
  const node = {
    query: {
      identity: { identityOf: vi.fn().mockResolvedValue(direct("New")) },
    },
  };
  await show("Alice", false, node);
  await act(async () => old.resolve(linked("Parent", "Child")));
  expect(current.displayName).toBe("New");
  expect(identityOf).toHaveBeenCalledOnce();
  expect(current.isLoading).toBe(false);
});

it("settles an active lookup failure and can read the next account", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  identityOf
    .mockRejectedValueOnce(new Error("offline"))
    .mockResolvedValueOnce(direct("Bob"));
  await show("Alice", true);
  expect(current.isLoading).toBe(false);
  expect(current.info.display).toBeNull();
  expect(log).toHaveBeenCalledOnce();
  await show("Bob", true);
  expect(current.info.display).toBe("Bob");
});

it("clears the previous name and judgements while confirming a removal", async () => {
  useSubStorage.mockReturnValue({ loading: false, result: direct("Alice") });
  await show("Alice");
  const pending = Promise.withResolvers();
  identityOf.mockReturnValueOnce(pending.promise);
  useSubStorage.mockReturnValue({ loading: false, result: none });
  await show("Alice");
  expect(current).toMatchObject({
    displayName: null,
    judgements: [],
    isLoading: true,
  });
  await act(async () => pending.resolve(none));
  expect(current).toMatchObject({
    type: "none",
    isLoading: false,
    displayName: null,
  });
});

it("refreshes names without resubscribing and discards an outdated batch", async () => {
  const old = Promise.withResolvers();
  const names = (name) => [{ unwrapOr: () => linked("Alice", name).unwrap() }];
  superOf.multi = vi
    .fn()
    .mockReturnValueOnce(old.promise)
    .mockResolvedValueOnce(names("New"));
  api.query.identity.subsOf = vi.fn();
  useSubStorage.mockReturnValue({
    loading: false,
    result: [10, [{ toJSON: () => "Child" }]],
  });
  await act(async () => root.render(<Children address="Alice" />));
  expect(current.isLoading).toBe(true);
  await act(async () => current.retry());
  await act(async () => old.resolve(names("Old")));
  expect(current).toMatchObject({
    subsDeposit: "10",
    subs: [["Child", "New"]],
    isLoading: false,
  });
  expect(api.query.identity.subsOf).not.toHaveBeenCalled();
  useSubStorage.mockReturnValue({ loading: false, result: [0, []] });
  await act(async () => root.render(<Children address="Alice" />));
  expect(current).toMatchObject({
    subsDeposit: "0",
    subs: [],
    isLoading: false,
  });
  expect(superOf.multi).toHaveBeenCalledTimes(2);
});

it("drops a pending deposit parent lookup when the next address has no link", async () => {
  useContextApi.mockReturnValue(api);
  superOf.mockResolvedValueOnce(linked("Parent", "Child"));
  const old = Promise.withResolvers();
  identityOf.mockReturnValueOnce(old.promise);
  await act(async () => root.render(<Deposit address="Alice" />));
  await act(async () => root.render(<Deposit address="Bob" />));
  await act(async () => old.resolve(direct("Old")));
  expect(current).toEqual({ isLoading: false });
});
