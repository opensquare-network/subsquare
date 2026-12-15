// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { configureStore } from "@reduxjs/toolkit";
import { Provider } from "react-redux";
import { beforeEach, afterEach, it, expect, vi } from "vitest";
import { backendApi } from "next-common/services/nextApi";
import { usePost } from "next-common/context/post";
import { useConditionalContextApi } from "next-common/context/migration/conditionalApi";
import { useScanHeight } from "next-common/hooks/scanHeight";
import useSubscribePost from "next-common/hooks/useSubscribePost";
import getVotes from "next-common/utils/democracy/votes";
import getKintVotes from "next-common/utils/democracy/votes/kintsugi";
import getElectorate from "next-common/utils/democracy/electorate";
import getKintElectorate from "next-common/utils/democracy/electorate/kintsugi";
import reducer from "next-common/store/reducers/democracy/votes";
import useDemocracyReferendum, {
  DemocracyReferendumStatusProvider,
} from "./status";

vi.mock("next-common/context/post", () => ({
  usePost: vi.fn(),
  useOnchainData: () => usePost().onchainData,
  usePostResource: () => ({
    capabilities: { votesPath: "democracy/referenda" },
  }),
}));
vi.mock("next-common/context/post/usePostApiPath", () => ({
  default: () => "democracy/referendums",
}));
vi.mock("next-common/context/migration/conditionalApi", () => ({
  useConditionalContextApi: vi.fn(),
}));
vi.mock("next-common/context/chain", () => ({
  useChainSettings: () => ({ assethubMigration: { timestamp: 200 } }),
}));
vi.mock("next-common/hooks/height", () => ({ default: () => 50 }));
vi.mock("next-common/hooks/scanHeight", () => ({ useScanHeight: vi.fn() }));
vi.mock("next-common/hooks/useSubscribePost", () => ({ default: vi.fn() }));
vi.mock("next-common/store/reducers/chainSlice", () => ({
  blockTimeSelector: () => 6000,
}));
vi.mock("next-common/services/nextApi", () => ({
  backendApi: { fetch: vi.fn() },
}));
vi.mock("next-common/utils/democracy/votes", () => ({ default: vi.fn() }));
vi.mock("next-common/utils/democracy/votes/kintsugi", () => ({
  default: vi.fn(),
}));
vi.mock("next-common/utils/democracy/electorate", () => ({ default: vi.fn() }));
vi.mock("next-common/utils/democracy/electorate/kintsugi", () => ({
  default: vi.fn(),
}));

let root, store, status, api, subscribe, stop;
function Probe() {
  status = useDemocracyReferendum();
  return null;
}

async function render(index, data = {}, kintsugi = false) {
  usePost.mockReturnValue({ referendumIndex: index, onchainData: data });
  await act(async () =>
    root.render(
      <Provider store={store}>
        <DemocracyReferendumStatusProvider key={index} kintsugi={kintsugi}>
          <Probe />
        </DemocracyReferendumStatusProvider>
      </Provider>,
    ),
  );
}
function notify(call, value, finished = false) {
  const callback = subscribe.mock.calls[call][1];
  const info = finished
    ? { isFinished: true, asFinished: { toJSON: () => value } }
    : { isOngoing: true, asOngoing: { toJSON: () => value } };
  return act(async () => callback({ isSome: true, unwrap: () => info }));
}
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.useFakeTimers();
  root = createRoot(document.createElement("div"));
  store = configureStore({ reducer });
  stop = vi.fn();
  subscribe = vi.fn().mockResolvedValue(stop);
  api = { query: { democracy: { referendumInfoOf: subscribe } } };
  useConditionalContextApi.mockReturnValue(api);
  useScanHeight.mockReturnValue(50);
  backendApi.fetch.mockResolvedValue({ result: [] });
  getVotes.mockResolvedValue([]);
  getElectorate.mockResolvedValue("100");
});
afterEach(() => {
  act(() => root.unmount());
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

it("keeps split and delegated archive votes and skips RPC for finished index zero", async () => {
  const delegation = {
    account: "Bob",
    target: "Alice",
    votes: 2,
    isDelegating: true,
  };
  backendApi.fetch.mockResolvedValue({
    result: [
      delegation,
      {
        account: "Alice",
        isSplit: true,
        ayeVotes: 5,
        ayeBalance: 50,
        nayVotes: 1,
        nayBalance: 10,
      },
    ],
  });
  await render(0, {
    state: { state: "Executed" },
    tally: { electorate: "318" },
    isFinal: false,
  });
  expect(backendApi.fetch.mock.calls[0][0]).toBe("democracy/referenda/0/votes");
  expect(store.getState().allVotes).toMatchObject([
    { aye: true, votes: 5, balance: 50 },
    delegation,
    { aye: false, votes: 1, balance: 10 },
  ]);
  expect(status.electorate).toBe("318");
  expect(subscribe).not.toHaveBeenCalled();
  expect(getVotes).not.toHaveBeenCalled();
  expect(getElectorate).not.toHaveBeenCalled();
  expect(useSubscribePost).toHaveBeenLastCalledWith(
    "democracy/referendums/0",
    true,
  );
});

it("switches referenda while requests and the unsubscribe handle are pending", async () => {
  const server = Promise.withResolvers(),
    votes = Promise.withResolvers(),
    issuance = Promise.withResolvers(),
    handle = Promise.withResolvers();
  const lateStop = vi.fn();
  backendApi.fetch.mockReturnValueOnce(server.promise);
  getVotes
    .mockReturnValueOnce(votes.promise)
    .mockResolvedValueOnce([{ account: "new" }]);
  getElectorate.mockReturnValueOnce(issuance.promise);
  subscribe.mockReturnValueOnce(handle.promise);
  await render(0);
  expect(store.getState().loading).toBe(true);
  await render(1);
  expect(backendApi.fetch.mock.calls[0][2].signal.aborted).toBe(true);
  await notify(0, { tally: { ayes: 1 } });
  await act(async () => {
    handle.resolve(lateStop);
    server.resolve({ result: [{ account: "stale" }] });
    votes.resolve([{ account: "stale" }]);
    issuance.resolve("1");
  });
  expect(lateStop).toHaveBeenCalledOnce();
  expect(store.getState()).toEqual({
    loading: false,
    allVotes: [{ account: "new" }],
  });
  expect(status).toMatchObject({
    electorate: "100",
    index: 1,
    status: { tally: undefined },
  });
});

it("keeps one live refresh in flight across status changes and cancels its timers", async () => {
  const votes = Promise.withResolvers(),
    server = Promise.withResolvers();
  backendApi.fetch.mockReturnValueOnce(server.promise);
  getVotes.mockReturnValueOnce(votes.promise);
  await render(0);
  await notify(0, { tally: { ayes: 2 } });
  await notify(0, { tally: { ayes: 3 } });
  expect(getVotes).toHaveBeenCalledOnce();
  expect(status.status.tally.ayes).toBe(3);
  await act(async () => votes.resolve([{ account: "live" }]));
  await act(async () => server.resolve({ result: [{ account: "fallback" }] }));
  expect(store.getState().allVotes).toEqual([{ account: "live" }]);
  await act(async () => vi.advanceTimersByTimeAsync(6000));
  expect(getVotes).toHaveBeenCalledTimes(2);
  await act(async () => vi.advanceTimersByTimeAsync(60000));
  expect(getVotes).toHaveBeenCalledTimes(2);
  const last = Promise.withResolvers();
  getVotes.mockReturnValueOnce(last.promise);
  await notify(0, { tally: { ayes: 4 } });
  await notify(0, { tally: { ayes: 5 } });
  await act(async () => last.resolve([]));
  act(() => root.render(null));
  await vi.advanceTimersByTimeAsync(60000);
  expect(getVotes).toHaveBeenCalledTimes(3);
  expect(stop).toHaveBeenCalledOnce();
  expect(store.getState()).toEqual({ loading: false, allVotes: null });
});

it("retains the final live snapshot if the archive is unavailable", async () => {
  getVotes.mockResolvedValue([{ account: "live" }]);
  await render(3);
  backendApi.fetch.mockResolvedValue({ error: { status: 500 } });
  await render(3, { isVoteFinished: true });
  expect(store.getState()).toEqual({
    loading: false,
    allVotes: [{ account: "live" }],
  });
});

it("ends live voting before the scanner catches up and then reloads archived votes", async () => {
  const old = Promise.withResolvers();
  getVotes.mockReturnValueOnce(old.promise);
  await render(2);
  await notify(0, { approved: false, end: 55 }, true);
  expect(status).toMatchObject({
    voteFinished: true,
    approved: false,
    voteFinishedHeight: 55,
  });
  expect(stop).toHaveBeenCalledOnce();
  expect(useSubscribePost).toHaveBeenLastCalledWith(
    "democracy/referendums/2",
    false,
  );
  backendApi.fetch.mockResolvedValue({ result: [{ account: "archived" }] });
  await render(2, { state: { state: "NotPassed" }, isFinal: false });
  await act(async () => old.resolve([{ account: "stale" }]));
  expect(store.getState().allVotes).toEqual([{ account: "archived" }]);
  expect(backendApi.fetch).toHaveBeenCalledTimes(2);
  expect(useSubscribePost).toHaveBeenLastCalledWith(
    "democracy/referendums/2",
    true,
  );
});

it("uses Kintsugi escrow supply and voting records", async () => {
  getKintElectorate.mockResolvedValue("77");
  getKintVotes.mockResolvedValue([{ account: "KINT" }]);
  await render(3, {}, true);
  expect(getKintElectorate).toHaveBeenCalledWith(api, 50);
  expect(getKintVotes).toHaveBeenCalledWith(api, 3);
  expect(status.electorate).toBe("77");
  expect(store.getState().allVotes).toEqual([{ account: "KINT" }]);
  expect(getVotes).not.toHaveBeenCalled();
  expect(getElectorate).not.toHaveBeenCalled();
});

it.each([
  [50, 210, false],
  [62, 210, true],
  [50, 100, true],
])(
  "limits execution polling at scan height %i for a referendum from %i",
  async (height, blockTime, stopped) => {
    useScanHeight.mockReturnValue(height);
    await render(0, {
      state: { state: "Passed" },
      indexer: { blockTime },
      willExecuteAt: 60,
    });
    expect(useSubscribePost).toHaveBeenLastCalledWith(
      "democracy/referendums/0",
      stopped,
    );
    expect(subscribe).not.toHaveBeenCalled();
  },
);
