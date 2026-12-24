// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import BlockPapi from "next-common/utils/papiUtils/blockPapi.mjs";
import MyVote, { useSharedMyReferendumVote } from "./index";
import Target, { useSharedDelegatingTargetReferendumVote } from "./delegating";

let api, blockHash, root, host;
const checkPallet = vi.fn(() => true);
vi.mock("next-common/context/papi", () => ({
  useContextPapi: () => ({ api, blockHash, checkPallet }),
}));
vi.mock("react-redux", () => ({ useSelector: () => 100 }));
vi.mock("next-common/store/reducers/chainSlice", () => ({
  latestHeightSelector: () => 100,
}));

function Delegate() {
  const [vote] = useSharedDelegatingTargetReferendumVote();
  return vote ?? "pending";
}

function Vote({ trackId }) {
  const [vote] = useSharedMyReferendumVote();
  return vote?.target ? (
    <Target trackId={trackId} target={vote.target}>
      <Delegate />
    </Target>
  ) : (
    vote ?? "pending"
  );
}

function connect(initial = {}) {
  const subscriptions = [];
  const getValue = vi.fn(async (address, trackId, options) =>
    options?.at === "best" ? initial[address] : "finalized",
  );
  const watchValue = vi.fn((address, trackId, options) => ({
    subscribe(observer) {
      const unsubscribe = vi.fn();
      subscriptions.push({
        emit: (value) => act(() => observer.next({ value })),
        fail: () => act(() => observer.error(new Error("Unavailable"))),
        unsubscribe,
      });
      if (address in initial) {
        observer.next({
          value: options?.at === "best" ? initial[address] : "finalized",
        });
      }
      return { unsubscribe };
    },
  }));
  api = {
    query: { ConvictionVoting: { VotingFor: { getValue, watchValue } } },
  };
  return { subscriptions, watchValue, getValue };
}

async function show(address = "A", trackId = 0) {
  await act(async () =>
    root.render(
      <MyVote address={address} trackId={trackId}>
        <Vote trackId={trackId} />
      </MyVote>,
    ),
  );
  vi.runOnlyPendingTimers();
}

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.useFakeTimers();
  host = document.createElement("div");
  root = createRoot(host);
  blockHash = null;
  checkPallet.mockReturnValue(true);
});
afterEach(() => {
  act(() => root.unmount());
  vi.runOnlyPendingTimers();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("follows both best votes on track zero, including a rollback and removal", async () => {
  const { subscriptions, watchValue } = connect({
    A: { target: "B" },
    B: "aye",
  });
  await show();
  expect(host.textContent).toBe("aye");
  expect(watchValue.mock.calls).toEqual([
    ["A", 0, { at: "best" }],
    ["B", 0, { at: "best" }],
  ]);
  const [self, delegate] = subscriptions;
  delegate.emit("nay");
  expect(host.textContent).toBe("nay");
  delegate.emit(undefined);
  expect(host.textContent).toBe("pending");
  self.emit("direct");
  vi.runOnlyPendingTimers();
  expect(delegate.unsubscribe).toHaveBeenCalledOnce();
  expect(host.textContent).toBe("direct");
  self.fail();
  expect(host.textContent).toBe("pending");
});

it("discards late votes when the target, signer, track or node changes", async () => {
  const { subscriptions } = connect({ A: { target: "B" }, B: "old" });
  await show();
  expect(subscriptions).toHaveLength(2);
  const [self, first] = subscriptions;
  self.emit({ target: "C" });
  expect(host.textContent).toBe("pending");
  subscriptions[2].emit("new");
  first.emit("late");
  expect(host.textContent).toBe("new");
  await show("D");
  expect(host.textContent).toBe("pending");
  subscriptions[3].emit("D/0");
  await show("D", 1);
  expect(host.textContent).toBe("pending");
  subscriptions[4].emit("D/1");
  const other = connect();
  await show("D", 1);
  expect(host.textContent).toBe("pending");
  other.subscriptions[0].emit("current");
  for (const sub of subscriptions) {
    expect(sub.unsubscribe).toHaveBeenCalledOnce();
    sub.emit("late");
  }
  expect(host.textContent).toBe("current");
  await show(null);
  expect(other.subscriptions[0].unsubscribe).toHaveBeenCalledOnce();
  await show("D", null);
  checkPallet.mockReturnValue(false);
  await show("D");
  expect(other.watchValue).toHaveBeenCalledOnce();
});

it("keeps block-bound reads historical and ignores them after returning to live data", async () => {
  const { getValue, watchValue } = connect({ A: "live" });
  const pending = Promise.withResolvers();
  getValue.mockReturnValueOnce(pending.promise);
  const live = api;
  blockHash = "0x1234";
  api = new BlockPapi(live, blockHash);
  await show();
  expect(getValue).toHaveBeenCalledWith("A", 0, { at: blockHash });
  expect(watchValue).not.toHaveBeenCalled();
  blockHash = null;
  api = live;
  await show();
  await act(async () => pending.resolve("old"));
  expect(host.textContent).toBe("live");
});
