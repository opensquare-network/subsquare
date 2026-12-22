// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import {
  useCombinedPreimageHashesLegacy,
  usePreimageHashesCommon,
} from "./usePreimageHashes";
import { usePreimageExists } from "./useNewReferendumCells";

vi.mock("next-common/context/api", () => ({ useContextApi: () => api }));
vi.mock("react-redux", () => ({ useSelector: () => trigger }));
vi.mock("next-common/store/reducers/preImagesSlice", () => ({
  preImagesTriggerSelector: vi.fn(),
}));
vi.mock("./usePreimageNew", () => ({ default: vi.fn() }));
vi.mock("next-common/utils", () => ({ isValidPreimageHash: vi.fn() }));
vi.mock("next-common/store/reducers/toastSlice", () => ({}));
vi.mock("next-common/context/page", () => ({}));
vi.mock("next-common/context/popup", () => ({}));
vi.mock("next-common/utils/consts/business/category", () => ({}));
vi.mock("next-common/components/summary/newProposalPopup", () => ({}));
vi.mock("next-common/utils/sendTransaction", () => ({}));

let root, api, trigger, result;
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  root = createRoot(document.createElement("div"));
  api = null;
  trigger = 0;
  result = null;
});
afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
});

function Probe({ useRead, arg }) {
  result = useRead(arg);
  return null;
}

async function render(useRead = useCombinedPreimageHashesLegacy, arg) {
  await act(async () => root.render(<Probe useRead={useRead} arg={arg} />));
}

function node(preimage) {
  return { query: { preimage } };
}

function row(hash, status = {}) {
  return [{ args: [{ toJSON: () => hash }] }, { toJSON: () => status }];
}

function hashes() {
  return result.hashes.map(({ data: [hash] }) => hash);
}

it.each(["statusFor", "requestStatusFor"])(
  "waits for the API and reads %s without the other storage",
  async (method) => {
    await render();
    expect(result.loading).toBe(true);
    const entries = vi.fn().mockResolvedValue([row("one")]);
    api = node({ [method]: { entries } });
    await render();
    expect(entries).toHaveBeenCalledExactlyOnceWith();
    expect(result.loading).toBe(false);
    expect(result.hashes).toEqual([{ data: ["one", {}], method }]);
    api = node({});
    await render();
    expect(result.loading).toBe(false);
    expect(result.hashes).toEqual([]);
  },
);

it("prefers requestStatusFor on duplicate hashes even when statusFor finishes last", async () => {
  const old = Promise.withResolvers();
  const ticket = { unrequested: { ticket: ["me", "12"] } };
  api = node({
    statusFor: { entries: () => old.promise },
    requestStatusFor: { entries: async () => [row("both", ticket)] },
  });
  await render();
  expect(result.loading).toBe(true);
  await act(async () => old.resolve([row("both"), row("old")]));
  expect(result.loading).toBe(false);
  expect(result.hashes).toEqual([
    { method: "requestStatusFor", data: ["both", ticket] },
    { method: "statusFor", data: ["old", {}] },
  ]);
});

it("drops previous rows even when two APIs share an entries function", async () => {
  const next = Promise.withResolvers();
  const entries = vi
    .fn()
    .mockResolvedValueOnce([row("first")])
    .mockReturnValueOnce(next.promise);
  api = node({ statusFor: { entries } });
  await render();
  expect(hashes()).toEqual(["first"]);
  api = node({ statusFor: { entries } });
  await render();
  expect(hashes()).toEqual([]);
  expect(result.loading).toBe(true);
  await act(async () => next.resolve([]));
  expect(result.loading).toBe(false);
  expect(result.error).toBeFalsy();
});

it("ignores late success and rejection across A to B to A", async () => {
  const first = Promise.withResolvers();
  const second = Promise.withResolvers();
  const a = node({
    requestStatusFor: {
      entries: vi
        .fn()
        .mockReturnValueOnce(first.promise)
        .mockResolvedValueOnce([row("latest")]),
    },
  });
  api = a;
  await render();
  api = node({ requestStatusFor: { entries: () => second.promise } });
  await render();
  api = a;
  await render();
  await act(async () => {
    first.resolve([row("stale")]);
    second.reject(new Error("late"));
  });
  expect(hashes()).toEqual(["latest"]);
  expect(result.error).toBeFalsy();
});

it("isolates method names and replacements on the same API", async () => {
  const previous = Promise.withResolvers();
  const entries = vi
    .fn()
    .mockReturnValueOnce(previous.promise)
    .mockResolvedValueOnce([row("new")]);
  api = node({ statusFor: { entries }, requestStatusFor: { entries } });
  await render(usePreimageHashesCommon, "statusFor");
  await render(usePreimageHashesCommon, "requestStatusFor");
  await act(async () => previous.resolve([row("old")]));
  expect(result.hashes).toEqual([["new", {}]]);
  const replacement = Promise.withResolvers();
  api.query.preimage.requestStatusFor.entries = () => replacement.promise;
  await render(usePreimageHashesCommon, "requestStatusFor");
  expect(result.hashes).toEqual([]);
  expect(result.loading).toBe(true);
  await act(async () => replacement.resolve([row("replaced")]));
  expect(result.hashes).toEqual([["replaced", {}]]);
});

it.each(["statusFor", "requestStatusFor"])(
  "ignores older %s refreshes resolving out of order",
  async (method) => {
    const stale = Promise.withResolvers();
    const entries = vi
      .fn()
      .mockReturnValueOnce(stale.promise)
      .mockResolvedValueOnce([row("latest")]);
    api = node({ [method]: { entries } });
    await render();
    trigger++;
    await render();
    await act(async () => stale.resolve([row("stale")]));
    expect(hashes()).toEqual(["latest"]);
    expect(result.loading).toBe(false);
  },
);

it.each(["statusFor", "requestStatusFor"])(
  "recovers from a rejected %s read without losing the other storage",
  async (method) => {
    const other = method === "statusFor" ? "requestStatusFor" : "statusFor";
    const error = new Error("offline");
    const entries = vi
      .fn()
      .mockRejectedValueOnce(error)
      .mockResolvedValueOnce([row("recovered")]);
    api = node({
      [method]: { entries },
      [other]: { entries: async () => [row("available")] },
    });
    await render();
    expect(result.loading).toBe(false);
    expect(result.error).toBe(error);
    expect(hashes()).toEqual(["available"]);
    await act(async () => result.retry());
    expect(result.error).toBeFalsy();
    expect(hashes().sort()).toEqual(["available", "recovered"]);
  },
);

it("ends initial loading on rejection and recovers on a new trigger", async () => {
  const entries = vi
    .fn()
    .mockRejectedValueOnce(new Error("offline"))
    .mockResolvedValueOnce([]);
  api = node({ statusFor: { entries } });
  await render();
  expect(result.loading).toBe(false);
  expect(result.error).toBeTruthy();
  trigger++;
  await render();
  expect(result).toMatchObject({ loading: false, hashes: [] });
  expect(result.error).toBeFalsy();
});

it("ignores both stores after unmount before converting codecs", async () => {
  const old = Promise.withResolvers();
  const current = Promise.withResolvers();
  api = node({
    statusFor: { entries: () => old.promise },
    requestStatusFor: { entries: () => current.promise },
  });
  await render();
  act(() => root.render(null));
  const item = row("late");
  const convert = vi.spyOn(item[1], "toJSON");
  await act(async () => {
    old.resolve([item]);
    current.reject(new Error("disconnected"));
  });
  expect(convert).not.toHaveBeenCalled();
});

it("keeps the referendum existence check working through same-node refreshes", async () => {
  const refresh = Promise.withResolvers();
  const entries = vi
    .fn()
    .mockResolvedValueOnce([row("proposal")])
    .mockReturnValueOnce(refresh.promise);
  api = node({ statusFor: { entries } });
  const proposal = { encodedHash: "proposal" };
  await render(usePreimageExists, proposal);
  expect(result).toBe(true);
  trigger++;
  await render(usePreimageExists, proposal);
  expect(result).toBe(true);
  await act(async () => refresh.resolve([]));
  expect(result).toBe(false);
});
