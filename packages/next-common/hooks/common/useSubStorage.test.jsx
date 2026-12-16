// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { subStorageRpc } from "./subStorageRpc";
import useSubStorage from "./useSubStorage";
import useConditionalSubStorage from "./useConditionalSubStorage";
import useSubFellowshipCoreMember from "next-common/hooks/fellowship/core/useSubFellowshipCoreMember";
import useSubCollectiveRank from "next-common/hooks/collectives/useSubCollectiveRank";

const api = {
  rpc: {},
  query: {
    fellowshipCore: { member: { key: (address) => `core:${address}` } },
    fellowshipCollective: { members: { key: (address) => `rank:${address}` } },
  },
};
vi.mock("next-common/context/api", () => ({ useContextApi: () => api }));
vi.mock("next-common/context/chain", () => ({ useChain: () => "collectives" }));
vi.mock("next-common/context/migration/conditionalApi", () => ({
  useConditionalContextApi: () => api,
}));
vi.mock("./subStorageRpc", () => ({ subStorageRpc: vi.fn() }));

let root, container, stop;
function Probe({ address }) {
  const { member, isLoading } = useSubFellowshipCoreMember(address);
  const { rank, loading } = useSubCollectiveRank(address);
  return (
    <span>
      {isLoading || loading
        ? "waiting"
        : `${member?.lastProof ?? "none"}/${rank ?? "none"}`}
    </span>
  );
}
async function render(address, count = 1) {
  await act(async () =>
    root.render(
      Array.from({ length: count }, (_, i) => (
        <Probe key={i} address={address} />
      )),
    ),
  );
}
function publish(index, value) {
  act(() => subStorageRpc.mock.calls[index][3](value));
}
function some(value) {
  return { isSome: true, unwrap: () => value };
}
function Storage({ params = ["Alice"], ...options }) {
  const { loading, result } = useSubStorage(
    "fellowshipCore",
    "member",
    params,
    options,
  );
  return loading ? "waiting" : result ?? "none";
}
async function show(children) {
  await act(async () => root.render(children));
}
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.useFakeTimers();
  container = document.createElement("div");
  root = createRoot(container);
  stop = vi.fn();
  subStorageRpc.mockResolvedValue(stop);
});
afterEach(() => {
  act(() => root.unmount());
  vi.runOnlyPendingTimers();
  vi.useRealTimers();
  vi.resetAllMocks();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("shares subscriptions and clears removed storage values, including candidate rank zero", async () => {
  await render("Alice", 2);
  expect(subStorageRpc).toHaveBeenCalledTimes(2);
  publish(0, some({ toJSON: () => ({ lastProof: 7 }) }));
  expect(container.textContent).toBe("waitingwaiting");
  publish(1, some({ rank: { toNumber: () => 0 } }));
  expect(container.textContent).toBe("7/07/0");
  await render("Alice");
  vi.runOnlyPendingTimers();
  expect(stop).not.toHaveBeenCalled();
  publish(0, { isSome: false });
  expect(container.textContent).toBe("none/0");
  publish(1, { isSome: false });
  expect(container.textContent).toBe("none/none");
  await render("Alice", 0);
  vi.runOnlyPendingTimers();
  expect(stop).toHaveBeenCalledTimes(2);
});
it("does not keep old data across addresses or subscribe to an absent address", async () => {
  await render("Alice");
  publish(0, some({ toJSON: () => ({ lastProof: 10 }) }));
  publish(1, some({ rank: { toNumber: () => 3 } }));
  expect(container.textContent).toBe("10/3");
  await render("Bob");
  vi.runOnlyPendingTimers();
  expect(container.textContent).toBe("waiting");
  publish(2, null);
  publish(3, null);
  expect(container.textContent).toBe("none/none");
  await render(undefined);
  vi.runOnlyPendingTimers();
  expect(subStorageRpc).toHaveBeenCalledTimes(4);
  expect(stop).toHaveBeenCalledTimes(4);
});
it("releases a late handle without overwriting a new subscription to the same address", async () => {
  const pending = Promise.withResolvers(),
    lateStop = vi.fn();
  subStorageRpc.mockReturnValueOnce(pending.promise);
  await render("Alice");
  await render("Alice", 0);
  vi.runOnlyPendingTimers();
  await render("Alice");
  publish(2, some({ toJSON: () => ({ lastProof: 8 }) }));
  publish(3, some({ rank: { toNumber: () => 2 } }));
  publish(0, some({ toJSON: () => ({ lastProof: 1 }) }));
  await act(async () => pending.resolve(lateStop));
  expect(container.textContent).toBe("8/2");
  expect(lateStop).toHaveBeenCalledOnce();
  await render("Alice", 0);
  vi.runOnlyPendingTimers();
  expect(stop).toHaveBeenCalledTimes(3);
  expect(lateStop).toHaveBeenCalledOnce();
});

it("isolates identical queries on separate API instances, including pending subscriptions", async () => {
  const pending = Promise.withResolvers();
  const lateStop = vi.fn();
  subStorageRpc.mockReturnValueOnce(pending.promise);
  const other = { ...api };
  await show(<Storage />);
  publish(0, "first");
  await show(<Storage api={other} />);
  expect(container.textContent).toBe("waiting");
  expect(subStorageRpc).toHaveBeenCalledTimes(2);
  publish(1, "second");
  publish(0, "late");
  expect(container.textContent).toBe("second");
  vi.runOnlyPendingTimers();
  await act(async () => pending.resolve(lateStop));
  expect(lateStop).toHaveBeenCalledOnce();
  await show(<Storage api={null} />);
  expect(container.textContent).toBe("waiting");
  vi.runOnlyPendingTimers();
  expect(stop).toHaveBeenCalledOnce();
});

it("never delivers another listener's result to a skipped callback", async () => {
  const callback = vi.fn();
  await show(
    <>
      <Storage />
      <Storage skip callback={callback} />
    </>,
  );
  publish(0, "live");
  expect(container.textContent).toBe("livenone");
  expect(callback).not.toHaveBeenCalled();
  await show(<Storage skip callback={callback} />);
  vi.runOnlyPendingTimers();
  expect(stop).toHaveBeenCalledOnce();
  await show(<Storage callback={callback} />);
  expect(container.textContent).toBe("waiting");
  publish(1, 0);
  expect(callback).toHaveBeenCalledWith(0);
});

it("keeps simultaneous APIs separate and shares a subscription during Strict Mode replay", async () => {
  await show(
    <React.StrictMode>
      <Storage />
      <Storage />
      <Storage api={{ ...api }} />
    </React.StrictMode>,
  );
  vi.runOnlyPendingTimers();
  expect(subStorageRpc).toHaveBeenCalledTimes(2);
  publish(0, "a");
  publish(1, "b");
  expect(container.textContent).toBe("aab");
  expect(stop).not.toHaveBeenCalled();
});

it("uses the encoded key for composite parameters and never drops a missing map argument", async () => {
  const key = vi.fn((...args) => JSON.stringify(args));
  const node = { rpc: {}, query: { fellowshipCore: { member: { key } } } };
  await show(
    <>
      <Storage api={node} params={["a,b", "c"]} />
      <Storage api={node} params={["a", "b,c"]} />
      <Storage api={node} params={[0, { token: "KINT" }]} />
      <Storage api={node} params={[null, { token: "KINT" }]} />
    </>,
  );
  expect(subStorageRpc).toHaveBeenCalledTimes(3);
  expect(key).toHaveBeenCalledTimes(3);
  publish(0, "a");
  publish(1, "b");
  publish(2, "c");
  expect(container.textContent).toBe("abcnone");
});

it("does not start RPCs or expose a live snapshot during SSR", async () => {
  expect(renderToString(<Storage />)).toBe("waiting");
  expect(subStorageRpc).not.toHaveBeenCalled();
  await show(<Storage />);
  publish(0, "live");
  expect(renderToString(<Storage />)).toBe("waiting");
  expect(renderToString(<Storage skip />)).toBe("none");
  expect(subStorageRpc).toHaveBeenCalledOnce();
});

function Conditional({ api, address }) {
  const { loading, result } = useConditionalSubStorage(
    "fellowshipCore",
    "member",
    [address],
    { api },
  );
  return loading ? "waiting" : result ?? "none";
}

function queryApi(query, live = false) {
  query.key = (address) => `member:${address}`;
  return {
    query: { fellowshipCore: { member: query } },
    rpc: live ? {} : undefined,
  };
}

it("reads historical blocks once without a subscription or live fallback", async () => {
  const late = Promise.withResolvers();
  const first = vi.fn(() => late.promise);
  const second = vi.fn().mockResolvedValue("new");
  const block = queryApi(first);
  await show(
    <>
      <Conditional api={block} address="Alice" />
      <Storage api={block} />
    </>,
  );
  expect(first).toHaveBeenCalledExactlyOnceWith("Alice");
  await show(<Storage api={queryApi(second)} />);
  expect(second).toHaveBeenCalledExactlyOnceWith("Alice");
  await act(async () => late.resolve("old"));
  expect(container.textContent).toBe("new");
  expect(subStorageRpc).not.toHaveBeenCalled();
});

it("releases late decorated subscriptions and ignores superseded callbacks", async () => {
  const late = Promise.withResolvers();
  const lateStop = vi.fn();
  const query = vi
    .fn()
    .mockReturnValueOnce(late.promise)
    .mockResolvedValue(stop);
  const node = queryApi(query, true);
  await show(<Conditional api={node} address="Alice" />);
  await show(<Conditional api={node} address="Bob" />);
  vi.runOnlyPendingTimers();
  act(() => query.mock.calls[1][1]("new"));
  act(() => query.mock.calls[0][1]("old"));
  await act(async () => late.resolve(lateStop));
  expect(lateStop).toHaveBeenCalledOnce();
  expect(container.textContent).toBe("new");
  expect(subStorageRpc).not.toHaveBeenCalled();
});

it("settles unavailable storage and failed requests and retries on a fresh mount", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  await show(<Storage api={{ query: {} }} />);
  expect(container.textContent).toBe("none");
  subStorageRpc.mockRejectedValueOnce(new Error("offline"));
  await show(<Storage />);
  expect(log).toHaveBeenCalledOnce();
  expect(container.textContent).toBe("none");
  await show(null);
  vi.runOnlyPendingTimers();
  await show(<Storage />);
  publish(1, "online");
  expect(container.textContent).toBe("online");
});
