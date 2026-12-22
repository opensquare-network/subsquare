// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { usePapiPreimageHashesCommon } from "next-common/hooks/usePreimageHashesPapi";
import PreImagesList from "./preImagesList";

vi.mock("next-common/context/papi", () => ({ useContextPapiApi: () => api }));
vi.mock("next-common/context/chain", () => ({
  useChainSettings: () => ({ enablePapi: true }),
}));
vi.mock("next-common/hooks/usePreimageHashes", () => ({}));
vi.mock("next-common/store/reducers/preImagesSlice", () => ({
  preImagesTriggerSelector: vi.fn(),
}));
vi.mock("react-redux", () => ({ useSelector: () => trigger }));
vi.mock("next-common/utils/hooks/useRealAddress", () => ({
  default: () => "me",
}));
vi.mock("next-common/utils", () => ({ isSameAddress: (a, b) => a === b }));
vi.mock("next-common/components/listTitleBar", () => ({ default: () => null }));
vi.mock("../searchBox", () => ({
  default: ({ setValue }) => (
    <button id="search" onClick={() => setValue("AB")} />
  ),
}));
vi.mock("./myDeposit", () => ({
  default: ({ setIsOn }) => (
    <button id="deposit" onClick={() => setIsOn(true)} />
  ),
}));
vi.mock("./desktop", () => ({ default: List }));
vi.mock("./mobile", () => ({ default: List }));

function List({ data, loading }) {
  return (
    <output>
      {loading
        ? "loading"
        : data.map(({ data: [hash] }) => hash).join(",") || "empty"}
    </output>
  );
}

let api, trigger, root, container;
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  root = createRoot(container);
  api = null;
  trigger = 0;
});
afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
});

function node(Preimage) {
  return { query: { Preimage } };
}

function row(hash, who = "me") {
  return {
    keyArgs: [{ asHex: () => hash }],
    value: {
      type: "Unrequested",
      value: { deposit: [who, 12n], maybe_ticket: [who, 12n] },
    },
  };
}

async function render(element = <PreImagesList />) {
  await act(async () => root.render(element));
}

function expectLists(text) {
  expect(
    Array.from(container.querySelectorAll("output"), (el) => el.textContent),
  ).toEqual([text, text]);
}

async function retry() {
  const button = container.querySelector("[role=status] button");
  expect(button?.textContent).toMatch(/retry/i);
  await act(async () => button.click());
}

it("hides the empty state until both failed reads recover with empty results", async () => {
  const getEntries = vi
    .fn()
    .mockRejectedValueOnce(new Error("offline"))
    .mockRejectedValueOnce(new Error("offline"))
    .mockResolvedValue([]);
  api = node({ StatusFor: { getEntries }, RequestStatusFor: { getEntries } });
  await render();
  expect(container.querySelector("output")).toBeNull();
  await retry();
  expect(getEntries).toHaveBeenCalledTimes(4);
  expectLists("empty");
  expect(container.textContent).not.toMatch(/retry/i);
});

it("keeps partial results visible and prefers the newer status on recovery", async () => {
  const pending = Promise.withResolvers();
  const healthy = vi.fn().mockResolvedValue([row("both", "other"), row("old")]);
  api = node({
    StatusFor: { getEntries: healthy },
    RequestStatusFor: {
      getEntries: vi
        .fn()
        .mockRejectedValueOnce(new Error("offline"))
        .mockReturnValueOnce(pending.promise),
    },
  });
  await render();
  expectLists("both,old");
  await retry();
  expectLists("both,old");
  await act(async () => pending.resolve([row("both")]));
  act(() => container.querySelector("#deposit").click());
  expectLists("both,old");
  expect(healthy).toHaveBeenCalledOnce();
});

it.each(["StatusFor", "RequestStatusFor"])(
  "retains the filters and rows while retrying only %s",
  async (method) => {
    const other = method === "StatusFor" ? "RequestStatusFor" : "StatusFor";
    const pending = Promise.withResolvers();
    const rows = (hash) => [row(hash), row("ab2", "other"), row("cd1")];
    const failed = vi
      .fn()
      .mockResolvedValueOnce(rows("ab1"))
      .mockRejectedValueOnce(new Error("offline"))
      .mockReturnValueOnce(pending.promise);
    const healthy = vi
      .fn()
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([row("ab4")]);
    api = node({
      [method]: { getEntries: failed },
      [other]: { getEntries: healthy },
    });
    await render();
    act(() => {
      container.querySelector("#search").click();
      container.querySelector("#deposit").click();
    });
    expectLists("ab1");
    trigger++;
    await render();
    expectLists("ab1,ab4");
    await retry();
    expectLists("ab1,ab4");
    await act(async () => pending.resolve(rows("ab3")));
    expectLists("ab3,ab4");
    expect(healthy).toHaveBeenCalledTimes(2);
    expect(container.textContent).not.toMatch(/retry/i);
  },
);

it("isolates clients sharing storage and ignores late successes and errors", async () => {
  const stale = Promise.withResolvers();
  const late = Promise.withResolvers();
  const current = Promise.withResolvers();
  const storage = {
    getEntries: vi
      .fn()
      .mockResolvedValueOnce([row("first")])
      .mockReturnValueOnce(stale.promise)
      .mockReturnValueOnce(late.promise)
      .mockReturnValueOnce(current.promise),
  };
  api = node({ StatusFor: storage });
  await render();
  expectLists("first");
  trigger++;
  await render();
  expectLists("first");
  api = node({ StatusFor: storage });
  await render();
  expectLists("loading");
  trigger++;
  await render();
  await act(async () => current.resolve([row("current")]));
  await act(async () => {
    stale.resolve([row("stale")]);
    late.reject(new Error("late"));
  });
  expectLists("current");
  expect(container.textContent).not.toMatch(/retry/i);
});

it("waits for PAPI and skips absent storage including missing runtime entries", async () => {
  await render();
  expectLists("loading");
  api = node({
    RequestStatusFor: { getEntries: async () => [row("available")] },
  });
  await render();
  expectLists("available");
  api = node({
    StatusFor: {
      getEntries: vi
        .fn()
        .mockRejectedValue(
          new Error("Runtime entry Storage(Preimage.StatusFor) not found"),
        ),
    },
  });
  await render();
  expectLists("empty");
  expect(container.textContent).not.toMatch(/retry/i);
});

it("isolates methods on one client and normalizes their different deposit fields", async () => {
  let result;
  function Probe({ method }) {
    result = usePapiPreimageHashesCommon(method);
    return null;
  }
  const pending = Promise.withResolvers();
  const storage = {
    getEntries: vi
      .fn()
      .mockResolvedValueOnce([row("old")])
      .mockReturnValueOnce(pending.promise),
  };
  api = node({ StatusFor: storage, RequestStatusFor: storage });
  await render(<Probe method="statusFor" />);
  expect(result.hashes[0][1].unrequested.deposit).toEqual(["me", "12"]);
  await render(<Probe method="requestStatusFor" />);
  expect(result).toMatchObject({ hashes: [], loading: true });
  await act(async () => pending.resolve([row("new")]));
  expect(result.hashes[0][1].unrequested.ticket).toEqual(["me", "12"]);
});
