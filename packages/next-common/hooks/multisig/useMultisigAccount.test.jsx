// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { backendApi } from "next-common/services/nextApi";
import useMultisigAccount from "./useMultisigAccount";

vi.mock("next-common/services/nextApi", () => ({
  backendApi: { fetch: vi.fn() },
}));

const alice = [{ multisigAddress: "one" }, { multisigAddress: "two" }];
const bob = [{ multisigAddress: "three" }];
const idle = { multisigs: [], total: 0, isLoading: false };
const pending = { ...idle, isLoading: true };
let root;
let requests;
let renders;

function Probe({ address }) {
  renders.push(useMultisigAccount(address));
  return null;
}

async function show(address) {
  renders = [];
  await act(async () => root.render(<Probe address={address} />));
  return renders[0];
}

function current() {
  return renders.at(-1);
}

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  root = createRoot(document.createElement("div"));
  requests = [];
  // Let even aborted requests settle to exercise out-of-order responses.
  backendApi.fetch.mockImplementation((path, params, options) => {
    const request = Promise.withResolvers();
    requests.push({ ...request, path, signal: options?.signal });
    return request.promise;
  });
});

afterEach(() => {
  act(() => root.unmount());
  backendApi.fetch.mockReset();
  vi.unstubAllGlobals();
});

it("stays idle without an address, including after disconnect and refresh", async () => {
  await show(undefined);
  act(() => current().refresh());
  expect(requests).toHaveLength(0);
  expect(current()).toMatchObject(idle);

  await show("alice");
  await act(async () => requests[0].resolve({ result: alice }));
  expect(await show("")).toMatchObject(idle);
  act(() => current().refresh());
  expect(requests).toHaveLength(1);
  expect(current()).toMatchObject(idle);
});

it("hides the previous list and total on the first render of each visit", async () => {
  await show("alice");
  expect(requests[0].path).toBe("users/alice/multisigs");
  await act(async () => requests[0].resolve({ result: alice }));
  expect(current()).toMatchObject({
    multisigs: alice,
    total: 2,
    isLoading: false,
  });

  expect(await show("bob")).toMatchObject(pending);
  expect(requests[1].path).toBe("users/bob/multisigs");
  expect(await show("alice")).toMatchObject(pending);
  await act(async () => requests[1].resolve({ result: bob }));
  expect(current()).toMatchObject(pending);
  await act(async () => requests[2].resolve({ result: [] }));
  expect(current()).toMatchObject(idle);
});

it("does not let an earlier response finish loading for another address", async () => {
  await show("alice");
  await show("bob");
  await act(async () => requests[0].resolve({ result: alice }));
  expect(current()).toMatchObject(pending);
  await act(async () => requests[1].resolve({ result: bob }));
  expect(current()).toMatchObject({
    multisigs: bob,
    total: 1,
    isLoading: false,
  });
});

it("ignores a late result and old refresh callbacks even after returning to the same address", async () => {
  const { refresh } = await show("alice");
  await show("bob");
  act(() => refresh());
  expect(requests).toHaveLength(2);
  await show("alice");
  act(() => refresh());
  expect(requests).toHaveLength(3);
  await act(async () => requests[2].resolve({ result: [] }));
  await act(async () => requests[0].resolve({ result: alice }));
  expect(current()).toMatchObject(idle);
});

it("lets the same mutation callback refresh repeatedly and only accepts the latest response", async () => {
  const { refresh } = await show("alice");
  await act(async () => requests[0].resolve({ result: alice }));
  await show("alice");
  expect(requests).toHaveLength(1);
  act(() => refresh());
  expect(current()).toMatchObject(pending);
  act(() => refresh());
  expect(requests).toHaveLength(3);
  expect(requests[2].path).toBe("users/alice/multisigs");
  await act(async () => requests[2].resolve({ result: [alice[1]] }));
  await act(async () => requests[1].resolve({ result: alice }));
  expect(current()).toMatchObject({
    multisigs: [alice[1]],
    total: 1,
    isLoading: false,
  });
});

it("aborts superseded reads on refresh, switch and unmount", async () => {
  await show("alice");
  expect(requests[0].signal?.aborted).toBe(false);
  act(() => current().refresh());
  expect(requests[0].signal.aborted).toBe(true);
  const { refresh } = await show("bob");
  expect(requests[1].signal.aborted).toBe(true);
  expect(requests[2].signal.aborted).toBe(false);
  await act(async () => requests[1].reject(new Error("late failure")));
  expect(current()).toMatchObject(pending);
  act(() => root.render(null));
  expect(requests[2].signal.aborted).toBe(true);
  act(() => refresh());
  expect(requests).toHaveLength(3);
});

it.each([
  { error: { message: "unavailable" } },
  { result: { length: 2 } },
  { result: null },
])("returns an empty array for %j", async (response) => {
  await show("alice");
  await act(async () => requests[0].resolve(response));
  expect(current()).toMatchObject(idle);
});

it("clears the list on a rejected refresh and allows a retry", async () => {
  const { refresh } = await show("alice");
  await act(async () => requests[0].resolve({ result: alice }));
  act(() => refresh());
  await act(async () => requests[1].reject(new Error("offline")));
  expect(current()).toMatchObject(idle);
  act(() => refresh());
  await act(async () => requests[2].resolve({ result: alice }));
  expect(current()).toMatchObject({
    multisigs: alice,
    total: 2,
    isLoading: false,
  });
});
