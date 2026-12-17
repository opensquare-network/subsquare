// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { useContextApi } from "next-common/context/api";
import useSubscribeIdentityDeposit from "./identity";

vi.mock("next-common/context/api", () => ({ useContextApi: vi.fn() }));

const ADDRESS = "address-a";
const OTHER_ADDRESS = "address-b";

let root;
let current;
let api;
let identityOf;
let subsOf;
let superOfMulti;

function Probe({ address, reloadKey = 0 }) {
  current = useSubscribeIdentityDeposit(address, reloadKey);
  return null;
}

function makeSubscription() {
  const calls = [];
  const subscribe = vi.fn((address, callback) => {
    const deferred = Promise.withResolvers();
    calls.push({ address, callback, deferred });
    return deferred.promise;
  });
  return { subscribe, calls };
}

function registration(name, deposit) {
  return {
    isNone: false,
    unwrap: () => ({
      info: { display: { asRaw: { toHuman: () => name } } },
      deposit: { toString: () => deposit },
    }),
  };
}

function subAccount(address) {
  return { toJSON: () => address };
}

function subsOfValue(deposit, accounts) {
  return [{ toString: () => deposit }, accounts];
}

function parentOption(name) {
  return {
    isSome: true,
    unwrap: () => ["parent", { asRaw: { toHuman: () => name } }],
  };
}

async function show(address, reloadKey) {
  await act(async () =>
    root.render(<Probe address={address} reloadKey={reloadKey} />),
  );
}

async function flush() {
  await act(async () => {});
}

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  root = createRoot(document.createElement("div"));
  identityOf = makeSubscription();
  subsOf = makeSubscription();
  superOfMulti = vi.fn().mockResolvedValue([]);
  api = {
    query: {
      identity: {
        identityOf: identityOf.subscribe,
        subsOf: subsOf.subscribe,
        superOf: { multi: superOfMulti },
      },
    },
  };
  useContextApi.mockReturnValue(api);
});

afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
  vi.resetAllMocks();
  vi.restoreAllMocks();
});

it("subscribes to the address identity and subs deposits", async () => {
  await show(ADDRESS);

  expect(identityOf.subscribe).toHaveBeenCalledWith(
    ADDRESS,
    expect.any(Function),
  );
  expect(subsOf.subscribe).toHaveBeenCalledWith(ADDRESS, expect.any(Function));
  expect(current.loading).toBe(true);

  await act(async () => {
    identityOf.calls[0].callback(registration("Alice", "100"));
  });
  expect(current.identityName).toBe("Alice");
  expect(current.identityDeposit).toBe("100");
  expect(current.loading).toBe(true);

  superOfMulti.mockResolvedValueOnce([parentOption("Sub One")]);
  await act(async () => {
    subsOf.calls[0].callback(subsOfValue("500", [subAccount("sub-1")]));
  });
  await flush();

  expect(superOfMulti).toHaveBeenCalledTimes(1);
  expect(superOfMulti.mock.calls[0][0]).toHaveLength(1);
  expect(superOfMulti.mock.calls[0][0][0].toJSON()).toBe("sub-1");
  expect(current.subsDeposit).toBe("500");
  expect(current.subs).toEqual([["sub-1", "Sub One"]]);
  expect(current.loading).toBe(false);
  expect(current.error).toBeNull();
});

it("handles an address without identity or sub accounts", async () => {
  await show(ADDRESS);

  await act(async () => {
    identityOf.calls[0].callback({ isNone: true });
  });
  await act(async () => {
    subsOf.calls[0].callback(subsOfValue("0", []));
  });

  expect(current.identityName).toBe("");
  expect(current.identityDeposit).toBe(0);
  expect(current.subsDeposit).toBe("0");
  expect(current.subs).toEqual([]);
  expect(current.loading).toBe(false);
  expect(superOfMulti).not.toHaveBeenCalled();
});

it("resets and ignores callbacks from the previous address", async () => {
  await show(ADDRESS);
  await act(async () => {
    identityOf.calls[0].callback(registration("Alice", "100"));
  });
  await act(async () => subsOf.calls[0].callback(subsOfValue("0", [])));
  expect(current.identityName).toBe("Alice");

  await show(OTHER_ADDRESS);
  expect(current.identityName).toBe("");
  expect(current.identityDeposit).toBeNull();
  expect(current.loading).toBe(true);

  await act(async () => {
    identityOf.calls[0].callback(registration("Old", "1"));
  });
  expect(current.identityName).toBe("");

  await act(async () => {
    identityOf.calls[1].callback(registration("Bob", "200"));
  });
  expect(current.identityName).toBe("Bob");
  expect(current.identityDeposit).toBe("200");
});

it("calls the previous unsubscribe handle on address change and reload", async () => {
  const firstUnsub = vi.fn();
  const otherUnsub = vi.fn();
  await show(ADDRESS);
  await act(async () => {
    identityOf.calls[0].deferred.resolve(firstUnsub);
    subsOf.calls[0].deferred.resolve(otherUnsub);
  });

  await show(ADDRESS, 1);
  expect(identityOf.subscribe).toHaveBeenCalledTimes(2);
  expect(firstUnsub).toHaveBeenCalledTimes(1);
  expect(otherUnsub).toHaveBeenCalledTimes(1);
});

it("releases a late unsubscribe handle after cleanup", async () => {
  const lateIdentityUnsub = vi.fn();
  const lateSubsUnsub = vi.fn();
  await show(ADDRESS);

  act(() => root.unmount());
  root = createRoot(document.createElement("div"));

  await act(async () => {
    identityOf.calls[0].deferred.resolve(lateIdentityUnsub);
    subsOf.calls[0].deferred.resolve(lateSubsUnsub);
  });

  expect(lateIdentityUnsub).toHaveBeenCalledTimes(1);
  expect(lateSubsUnsub).toHaveBeenCalledTimes(1);
});

it("ignores a late superOf lookup after switching address", async () => {
  const multiDeferred = Promise.withResolvers();
  superOfMulti.mockReturnValueOnce(multiDeferred.promise);
  await show(ADDRESS);
  await act(async () => {
    subsOf.calls[0].callback(subsOfValue("500", [subAccount("sub-1")]));
  });

  await show(OTHER_ADDRESS);
  await act(async () => multiDeferred.resolve([parentOption("Old Sub")]));
  await flush();

  expect(current.subs).toBeNull();
  expect(current.subsDeposit).toBeNull();
  expect(current.loading).toBe(true);
});

it("exposes subscription errors and finishes loading", async () => {
  identityOf.subscribe.mockImplementationOnce(() =>
    Promise.reject(new Error("rpc down")),
  );
  await show(ADDRESS);
  await act(async () => {
    subsOf.calls[0].callback(subsOfValue("0", []));
  });

  expect(current.error).toBeInstanceOf(Error);
  expect(current.loading).toBe(false);
});

it("does nothing when the identity pallet is unavailable", async () => {
  useContextApi.mockReturnValue({ query: {} });
  await show(ADDRESS);

  expect(identityOf.subscribe).not.toHaveBeenCalled();
  expect(current.identityDeposit).toBeNull();
  expect(current.loading).toBe(false);
});
