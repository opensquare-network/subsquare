// @vitest-environment jsdom
import React from "react";
import { createRoot, hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import WindowSizeProvider from "next-common/context/windowSize";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { usePapiPreimageHashesCommon } from "next-common/hooks/usePreimageHashesPapi";
import queryDeposits from "next-common/hooks/account/deposit/fetch/preimage/papi";
import BlockPapi from "next-common/utils/papiUtils/blockPapi.mjs";
import PreImagesList from "./preImagesList";

vi.mock("next-common/context/papi", () => ({
  useContextPapiApi: () => api,
  useContextPapi: () => ({ api, client }),
}));
vi.mock("next-common/context/chain", () => ({
  useChainSettings: () => ({
    enablePapi,
    subsquareGraphql: { intime: { preimage: graphql } },
  }),
}));
vi.mock("next-common/hooks/usePreimageHashes", () => ({
  useCombinedPreimageHashesLegacy: () => ({ hashes: legacy }),
}));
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
vi.mock("./desktop", () => ({
  default: (props) => <List {...props} layout="desktop" />,
}));
vi.mock("./mobile", () => ({
  default: (props) => <List {...props} layout="mobile" />,
}));

function List({ data, loading, layout }) {
  React.useEffect(() => {
    mounts.push(layout);
    return () => released.push(layout);
  }, [layout]);
  return (
    <output data-layout={layout}>
      {loading
        ? "loading"
        : data.map(({ data: [hash] }) => hash).join(",") || "empty"}
    </output>
  );
}

let api, client, trigger, root, container;
let enablePapi, graphql, mounts, released;
const legacy = ["ab1", "ab2", "cd1"].map((hash) => ({
  method: "statusFor",
  data: [
    hash,
    { unrequested: { deposit: [hash === "ab2" ? "other" : "me", 12] } },
  ],
}));
beforeEach(() => {
  enablePapi = true;
  graphql = false;
  mounts = [];
  released = [];
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  root = createRoot(container);
  api = null;
  client = null;
  trigger = 0;
});
afterEach(() => {
  act(() => root.unmount());
  vi.useRealTimers();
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
  await act(async () =>
    root.render(<WindowSizeProvider>{element}</WindowSizeProvider>),
  );
}

function expectLists(text) {
  expect(
    Array.from(container.querySelectorAll("output"), (el) => el.textContent),
  ).toEqual([text]);
}

it.each(["StatusFor", "RequestStatusFor"])(
  "shows notes and removes unnotes before finality in the %s list and deposits",
  async (storage) => {
    const entry = row("ab1");
    entry.value.value.ticket = ["me", 12n];
    let best = [];
    let finalized = [];
    const getEntries = vi.fn(async (options) =>
      options?.at === "best" ? best : finalized,
    );
    api = node({ [storage]: { getEntries } });
    await render();
    expectLists("empty");
    best = [entry];
    trigger++;
    await render();
    expect.soft(container.querySelector("output").textContent).toBe("ab1");
    expect
      .soft(await queryDeposits(api, "me"))
      .toMatchObject([{ hash: "ab1", deposit: "12" }]);
    finalized = best;
    best = [];
    trigger++;
    await render();
    expect.soft(container.querySelector("output").textContent).toBe("empty");
    expect(await queryDeposits(api, "me")).toEqual([]);
    expect(getEntries).toHaveBeenCalledTimes(5);
  },
);

it("leaves the block option to BlockPapi for both enumerations", async () => {
  const getEntries = vi.fn(async () => []);
  api = new BlockPapi(
    node({ StatusFor: { getEntries }, RequestStatusFor: { getEntries } }),
    "0xblock",
  );
  await render();
  await queryDeposits(api, "me");
  expect(getEntries.mock.calls).toEqual(Array(4).fill([{ at: "0xblock" }]));
});

function mockHeads() {
  const observers = new Set();
  client = {
    bestBlocks$: {
      subscribe(observer) {
        observers.add(observer);
        observer.next([{ number: 10 }, { number: 8 }]);
        return { unsubscribe: () => observers.delete(observer) };
      },
    },
  };
  const advance = (number) =>
    act(async () => {
      for (const observer of observers) {
        observer.next([{ number: number + 2 }, { number }]);
      }
    });
  return { advance, observers };
}

it("corrects a reverted note once at finality without rescanning each block", async () => {
  vi.useFakeTimers();
  const { advance, observers } = mockHeads();
  const getEntries = vi
    .fn()
    .mockResolvedValueOnce([])
    .mockResolvedValueOnce([row("ab1")])
    .mockResolvedValue([]);
  api = node({ RequestStatusFor: { getEntries } });
  await render();
  trigger++;
  await render();
  expectLists("ab1");
  await advance(9);
  expect(getEntries).toHaveBeenCalledTimes(2);
  await advance(10);
  expectLists("empty");
  await advance(11);
  await act(async () => vi.advanceTimersByTimeAsync(60000));
  expect(getEntries).toHaveBeenCalledTimes(3);
  expect(observers.size).toBe(0);
});

it("bounds the correction on a lagging node and cancels it on a node switch", async () => {
  vi.useFakeTimers();
  const { observers } = mockHeads();
  const getEntries = vi.fn().mockResolvedValue([]);
  api = node({ RequestStatusFor: { getEntries } });
  await render();
  trigger++;
  await render();
  getEntries.mockResolvedValue([row("ab1")]);
  await act(async () => vi.advanceTimersByTimeAsync(60000));
  expectLists("ab1");
  expect(getEntries).toHaveBeenCalledTimes(3);
  expect(observers.size).toBe(0);
  trigger++;
  await render();
  expect(observers.size).toBeGreaterThan(0);
  client = null;
  api = node({});
  await render();
  expect(observers.size).toBe(0);
  expectLists("empty");
});

it("does not add a finality refresh to GraphQL's delayed triggers", async () => {
  graphql = true;
  const { observers } = mockHeads();
  api = node({});
  await render();
  trigger++;
  await render();
  expect(observers.size).toBe(0);
});

it.each([true, false])(
  "hydrates only the visible layout and retains filters on resize (PAPI %s)",
  async (papi) => {
    enablePapi = papi;
    const getEntries = vi.fn(async () => [
      row("ab1"),
      row("ab2", "other"),
      row("cd1"),
    ]);
    api = node({ RequestStatusFor: { getEntries } });
    const page = (
      <WindowSizeProvider>
        <PreImagesList />
      </WindowSizeProvider>
    );
    vi.stubGlobal("innerWidth", 390);
    const html = renderToString(page);
    expect(html).not.toContain("<output");
    act(() => root.unmount());
    container.innerHTML = html;
    const onRecoverableError = vi.fn();
    await act(async () => {
      root = hydrateRoot(container, page, { onRecoverableError });
    });
    expect(onRecoverableError).not.toHaveBeenCalled();
    expect(mounts).toEqual(["mobile"]);
    expectLists("ab1,ab2,cd1");
    act(() => {
      container.querySelector("#search").click();
      container.querySelector("#deposit").click();
    });
    for (const width of [1023, 1024, 1440, 390]) {
      vi.stubGlobal("innerWidth", width);
      act(() => {
        window.dispatchEvent(new Event("resize"));
      });
      expectLists("ab1");
      expect(container.querySelector("output").dataset.layout).toBe(
        width < 1024 ? "mobile" : "desktop",
      );
    }
    expect(mounts).toEqual(["mobile", "desktop", "mobile"]);
    expect(released).toEqual(["mobile", "desktop"]);
    expect(getEntries).toHaveBeenCalledTimes(papi ? 1 : 0);
  },
);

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
