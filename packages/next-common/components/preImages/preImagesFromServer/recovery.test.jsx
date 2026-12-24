// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import WindowSizeProvider from "next-common/context/windowSize";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { RpcFailoverContext } from "next-common/context/api/rpcFailover";
import { getCachedMetadata } from "next-common/utils/papi/getCachedMetadata";
import { queryPreimages } from "./gql";
import reducer, {
  incPreImagesTrigger,
} from "next-common/store/reducers/preImagesSlice";
import PreImagesList from "./index";

const { query } = vi.hoisted(() => ({ query: vi.fn() }));
vi.mock("@apollo/client", () => ({
  gql: String.raw,
  InMemoryCache: class {},
  ApolloClient: class {
    query = query;
  },
}));
vi.mock("next-common/utils/constants", () => ({ CHAIN: "test" }));
vi.mock("next-common/utils/consts/settings", () => ({
  default: () => ({ subsquareGraphql: { domain: "test" } }),
}));
vi.mock("next-common/utils/env/preimage", () => ({
  hasPreimagesGraphQL: () => true,
}));
vi.mock("next-common/context/api/rpcFailover", () => ({
  RpcFailoverContext: React.createContext(null),
}));
vi.mock("next-common/context/api", () => ({ useContextApi: () => api }));
vi.mock("next-common/context/papi", () => ({
  useContextPapi: () => ({ client, ...connection }),
}));
vi.mock("next-common/context/chain", () => ({
  useChainSettings: () => ({ enablePapi }),
}));
vi.mock("next-common/hooks/preimages/useRelayChainMetadata", () => ({
  default: () => null,
}));
vi.mock("next-common/utils/papi/getCachedMetadata", () => ({
  getCachedMetadata: vi.fn(async () => null),
}));
vi.mock("next-common/components/proposal/preImage", () => ({
  parsePreImageCall: vi.fn(),
}));
vi.mock("react-redux", () => ({
  useSelector: (select) => select({ preImages: { trigger, hash } }),
}));
vi.mock("next-common/utils/hooks/useRealAddress", () => ({
  default: () => "me",
}));
vi.mock("next-common/utils", () => ({ isSameAddress: (a, b) => a === b }));
vi.mock("next-common/components/listTitleBar", () => ({
  default: ({ titleCount }) => <span>{titleCount}</span>,
}));
vi.mock("../../searchBox", () => ({
  default: ({ value, setValue }) => (
    <button id="search" onClick={() => setValue("AB")}>
      {value}
    </button>
  ),
}));
vi.mock("../myDeposit", () => ({
  default: ({ isOn, setIsOn }) => (
    <button id="deposit" onClick={() => setIsOn(!isOn)}>
      {String(isOn)}
    </button>
  ),
}));
vi.mock("./desktop", () => ({ default: List }));
vi.mock("./mobile", () => ({ default: List }));

function List({ data, loading }) {
  return (
    <output>
      {loading && !data
        ? "loading"
        : data?.length
        ? data.map(({ hash }) => hash).join(",")
        : "empty"}
    </output>
  );
}

let container, root, trigger, hash, api, client, enablePapi, connection;
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  root = createRoot(container);
  trigger = 0;
  hash = undefined;
  api = { registry: {} };
  client = {};
  connection = {};
  enablePapi = true;
});
afterEach(() => {
  act(() => root.unmount());
  query.mockReset();
  getCachedMetadata.mockReset();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

async function render(failover = null) {
  await act(async () =>
    root.render(
      <RpcFailoverContext.Provider value={failover}>
        <WindowSizeProvider>
          <PreImagesList />
        </WindowSizeProvider>
      </RpcFailoverContext.Provider>,
    ),
  );
}

function response(...hashes) {
  return {
    data: {
      preimages: hashes.map((hash) => ({
        hash,
        unrequested: { ticket: { who: hash.endsWith("2") ? "other" : "me" } },
      })),
    },
  };
}

function expectLists(text) {
  expect(
    Array.from(
      container.querySelectorAll("output"),
      (node) => node.textContent,
    ),
  ).toEqual([text]);
}

const target = `0x${"ab".repeat(32)}`;
it.each([undefined, "bad"])(
  "keeps full refreshes without a valid hash (%s)",
  (hash) => {
    vi.useFakeTimers();
    const dispatch = vi.fn();
    incPreImagesTrigger(hash)(dispatch);
    vi.runAllTimers();
    expect(dispatch.mock.calls.map(([action]) => action.payload)).toEqual([
      undefined,
      undefined,
      undefined,
    ]);
  },
);
it("limits the first two GraphQL refreshes to a known hash and reconciles the full list at nine seconds", () => {
  vi.useFakeTimers();
  let state;
  incPreImagesTrigger(target)((action) => {
    state = reducer(state, action);
  });
  vi.advanceTimersByTime(4999);
  expect(state).toBeUndefined();
  vi.advanceTimersByTime(1);
  expect(state).toMatchObject({ trigger: 1, hash: target });
  vi.advanceTimersByTime(1000);
  expect(state).toMatchObject({ trigger: 2, hash: target });
  vi.advanceTimersByTime(3000);
  expect(state.trigger).toBe(3);
  expect(state.hash).toBeFalsy();
});

it("inserts, updates and removes one hash without losing its neighbors", async () => {
  query
    .mockResolvedValueOnce(response("0xaa", "0xbb"))
    .mockResolvedValueOnce(response(target))
    .mockResolvedValueOnce(response(target))
    .mockResolvedValueOnce(response());
  await render();
  hash = target;
  for (const rows of [
    `0xaa,${target},0xbb`,
    `0xaa,${target},0xbb`,
    "0xaa,0xbb",
  ]) {
    trigger++;
    await render();
    expectLists(rows);
    const options = query.mock.lastCall[0];
    expect(options.variables).toEqual({ hash: target });
    expect(options.query).toMatch(/preimages\(hash: \$hash\)/);
  }
});

it("rejects other hashes and duplicate matches, then retries with a full read", async () => {
  query.mockResolvedValueOnce(response(target, target));
  await expect(queryPreimages(target)).rejects.toThrow();
  query
    .mockResolvedValueOnce(response("old"))
    .mockResolvedValueOnce(response("wrong"))
    .mockResolvedValueOnce(response("recovered"));
  await render();
  hash = target;
  trigger++;
  await render();
  expectLists("old");
  await retry();
  expectLists("recovered");
  expect(query.mock.lastCall[0].variables?.hash).toBeFalsy();
});

it("loads full rows on first visit, overlapping changes and client replacement", async () => {
  const stale = Promise.withResolvers();
  query
    .mockResolvedValueOnce(response("a"))
    .mockReturnValueOnce(stale.promise)
    .mockResolvedValueOnce(response("a", "b"))
    .mockResolvedValueOnce(response("c"));
  hash = target;
  await render();
  expectLists("a");
  trigger++;
  await render();
  trigger++;
  hash = `0x${"bb".repeat(32)}`;
  await render();
  await act(async () => stale.resolve(response(target)));
  expectLists("a,b");
  client = {};
  trigger++;
  await render();
  expectLists("c");
  expect(query.mock.calls.map(([options]) => options.variables?.hash)).toEqual([
    undefined,
    target,
    undefined,
    undefined,
  ]);
});

it("keeps one server list and reuses the decoded rows across breakpoints", async () => {
  query.mockResolvedValueOnce(response("ab1", "ab2", "cd1"));
  vi.stubGlobal("innerWidth", 390);
  await render();
  expectLists("ab1,ab2,cd1");
  act(() => container.querySelector("#deposit").click());
  vi.stubGlobal("innerWidth", 1024);
  act(() => {
    window.dispatchEvent(new Event("resize"));
  });
  expectLists("ab1,cd1");
  expect(query).toHaveBeenCalledOnce();
});

function retry() {
  const button = Array.from(container.querySelectorAll("button")).find((item) =>
    /retry/i.test(item.textContent),
  );
  expect(button).toBeDefined();
  return act(async () => button.click());
}

it("propagates Apollo failures and makes independent no-cache requests", async () => {
  const error = new Error("offline");
  query.mockRejectedValueOnce(error);
  await expect(queryPreimages()).rejects.toBe(error);
  expect(query).toHaveBeenCalledWith(
    expect.objectContaining({
      fetchPolicy: "no-cache",
      context: { queryDeduplication: false },
    }),
  );
});

it.each([{}, { preimages: null }, { preimages: {} }])(
  "rejects an invalid response %j",
  async (data) => {
    query.mockResolvedValueOnce({ data });
    await expect(queryPreimages()).rejects.toThrow();
  },
);

it("offers retry on initial failure and shows empty only after success", async () => {
  query
    .mockRejectedValueOnce(new Error("offline"))
    .mockResolvedValueOnce(response());
  await render();
  expect(container.textContent).not.toMatch(/empty|loading/);
  await retry();
  expectLists("empty");
  expect(container.textContent).not.toMatch(/retry/i);
});

it("keeps both filters and the last valid rows through refresh failure and retry", async () => {
  query
    .mockResolvedValueOnce(response("ab1", "ab2", "cd1"))
    .mockRejectedValueOnce(new Error("offline"))
    .mockResolvedValueOnce(response("ab3", "ab2", "cd3"));
  await render();
  act(() => {
    container.querySelector("#search").click();
    container.querySelector("#deposit").click();
  });
  expectLists("ab1");
  trigger++;
  await render();
  expectLists("ab1");
  expect(container.querySelector("span").textContent).toBe("1");
  await retry();
  expectLists("ab3");
  expect(container.textContent).not.toMatch(/retry/i);
});

it.each([true, false])(
  "isolates pending and completed rows on client change (PAPI %s)",
  async (papi) => {
    enablePapi = papi;
    const stale = Promise.withResolvers();
    const current = Promise.withResolvers();
    query
      .mockResolvedValueOnce(response("first"))
      .mockReturnValueOnce(stale.promise)
      .mockReturnValueOnce(current.promise);
    await render();
    expectLists("first");
    trigger++;
    await render();
    if (papi) client = {};
    else api = { registry: {} };
    await render();
    expectLists("loading");
    await act(async () => current.reject(new Error("offline")));
    await act(async () => stale.resolve(response("obsolete")));
    expect(container.textContent).not.toMatch(/first|obsolete|empty|loading/);
    expect(container.textContent).toMatch(/retry/i);
  },
);

it("keeps the latest refresh when an earlier request rejects late", async () => {
  const stale = Promise.withResolvers();
  query
    .mockReturnValueOnce(stale.promise)
    .mockResolvedValueOnce(response("latest"));
  await render();
  trigger++;
  await render();
  await act(async () => stale.reject(new Error("late")));
  expectLists("latest");
  expect(container.textContent).not.toMatch(/retry/i);
});

it("retries PAPI initialization before querying the list when failover is unavailable", async () => {
  client = null;
  const retryConnection = vi.fn();
  connection = { connectionStatus: "connecting", retryConnection };
  await render();
  expectLists("loading");
  connection.connectionStatus = "error";
  connection.connectionError = new Error("metadata timed out");
  await render();
  expect(container.textContent).not.toMatch(/loading|empty/);
  expect(container.querySelector("[role=status]").textContent).toMatch(
    /connect/i,
  );
  await retry();
  expect(retryConnection).toHaveBeenCalledOnce();
  expect(query).not.toHaveBeenCalled();
  client = {};
  connection = { connectionStatus: "ready" };
  query.mockResolvedValueOnce(response("fresh"));
  await render();
  expectLists("fresh");
});

it("keeps filtered rows after a metadata timeout and ignores the superseded read", async () => {
  const stale = Promise.withResolvers();
  query
    .mockResolvedValueOnce(response("ab1", "cd1"))
    .mockResolvedValueOnce(response("ab-old"))
    .mockResolvedValueOnce(response("ab-failed"))
    .mockResolvedValueOnce(response("ab3", "cd3"));
  await render();
  act(() => container.querySelector("#search").click());
  getCachedMetadata
    .mockReturnValueOnce(stale.promise)
    .mockRejectedValueOnce(new Error("RPC timed out"));
  trigger++;
  await render();
  const signal = getCachedMetadata.mock.lastCall[1];
  trigger++;
  await render();
  expectLists("ab1");
  expect(container.textContent).toMatch(/unable to refresh/i);
  await retry();
  expectLists("ab3");
  await act(async () => stale.resolve(null));
  expectLists("ab3");
  expect(signal?.aborted).toBe(true);
  expect(container.textContent).not.toMatch(/retry/i);
});

it("cancels list metadata when unmounted", async () => {
  query.mockResolvedValueOnce(response("a"));
  getCachedMetadata.mockReturnValueOnce(new Promise(() => {}));
  await render();
  const signal = getCachedMetadata.mock.lastCall[1];
  await act(async () => root.render(null));
  expect(signal?.aborted).toBe(true);
});

it("leaves retries to RPC failover until PAPI connects and ignores legacy connections", async () => {
  const reconnect = vi.fn();
  client = null;
  connection = {
    connectionStatus: "error",
    connectionError: new Error("offline"),
    retryConnection: vi.fn(),
  };
  await render({ exhausted: true, retry: reconnect });
  await retry();
  expect(reconnect).toHaveBeenCalledOnce();
  expect(connection.retryConnection).not.toHaveBeenCalled();
  expect(query).not.toHaveBeenCalled();
  client = {};
  connection = { connectionStatus: "ready" };
  query.mockResolvedValueOnce(response("connected"));
  await render();
  api = {};
  await render();
  expect(query).toHaveBeenCalledOnce();
  expectLists("connected");
});
