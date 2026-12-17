// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { fetchAllMultisigs } from "next-common/services/multisig";
import useQueryAllMultisigData from "./useQueryAllMultisigData";

vi.mock("@polkadot/util-crypto", () => ({
  isAddress: (address) =>
    typeof address === "string" &&
    ["addr-a", "addr-b", "addr-bad"].includes(address),
}));
vi.mock("next-common/services/multisig", () => ({
  fetchAllMultisigs: vi.fn(),
}));

let root;
let current;

function Probe(props) {
  current = useQueryAllMultisigData(props);
  return null;
}

async function show(props) {
  await act(async () => root.render(<Probe {...props} />));
}

async function flush() {
  await act(async () => {});
}

function deferred() {
  return Promise.withResolvers();
}

const pageA = { total: 1, offset: 0, limit: 15, multisigs: [{ address: "a" }] };
const pageB = { total: 2, offset: 0, limit: 15, multisigs: [{ address: "b" }] };

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  root = createRoot(document.createElement("div"));
  fetchAllMultisigs.mockReset();
  fetchAllMultisigs.mockResolvedValue(pageA);
});

afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
  vi.resetAllMocks();
  vi.restoreAllMocks();
});

it("loads the multisig list for the address, type, offset and limit", async () => {
  await show({
    search: "addr-a",
    queryType: "multisig",
    offset: 15,
    limit: 15,
  });
  await flush();

  expect(fetchAllMultisigs).toHaveBeenCalledTimes(1);
  expect(fetchAllMultisigs.mock.calls[0][0]).toMatchObject({
    search: "addr-a",
    queryType: "multisig",
    offset: 15,
    limit: 15,
    signal: expect.any(AbortSignal),
  });
  expect(current.isLoading).toBe(false);
  expect(current.data).toEqual(pageA);
});

it("returns an empty list for an invalid search without querying", async () => {
  await show({ search: "not-an-address" });
  await flush();

  expect(fetchAllMultisigs).not.toHaveBeenCalled();
  expect(current.isLoading).toBe(false);
  expect(current.data).toEqual({ multisigs: [], total: 0 });
});

it("drops a late response from a previous search or page", async () => {
  const oldRequest = deferred();
  const newRequest = deferred();
  fetchAllMultisigs
    .mockReturnValueOnce(oldRequest.promise)
    .mockReturnValueOnce(newRequest.promise);

  await show({ search: "addr-a", offset: 0 });
  await show({ search: "addr-b", offset: 0, queryType: "signatory" });

  expect(current.isLoading).toBe(true);
  expect(current.data).toBeNull();
  expect(fetchAllMultisigs.mock.calls[0][0].signal.aborted).toBe(true);

  newRequest.resolve(pageB);
  await flush();
  expect(current.data).toEqual(pageB);
  expect(current.isLoading).toBe(false);

  oldRequest.resolve(pageA);
  await flush();
  expect(current.data).toEqual(pageB);
});

it("settles loading after a failed request", async () => {
  fetchAllMultisigs.mockRejectedValue(new Error("gateway down"));

  await show({ search: "addr-a" });
  await flush();

  expect(current.isLoading).toBe(false);
  expect(current.data).toBeNull();
});
