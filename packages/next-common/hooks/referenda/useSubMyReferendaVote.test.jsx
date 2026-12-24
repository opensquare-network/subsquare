// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import useVote, { getReferendaDirectVote } from "./useSubMyReferendaVote";

let api, root, state;
vi.mock("next-common/context/api", () => ({ useContextApi: () => api }));
vi.mock("next-common/context/chain", () => ({ useChain: () => "polkadot" }));
vi.mock("next-common/utils", () => ({ toPercentage: vi.fn() }));

const delegate = (target) => ({
  delegating: { target, conviction: "Locked2x", balance: 10 },
});
const casting = (votes = []) => ({
  casting: { votes, delegations: { votes: 7 } },
});
const aye = { standard: { vote: 128 } };
const nay = { standard: { vote: 0 } };
const codec = (value) => ({ toJSON: () => value });

function connect(initial = {}) {
  const subscriptions = [];
  const votingFor = vi.fn(async (address, trackId, callback) => {
    if (!callback) return codec(initial[address]);
    const stop = vi.fn();
    subscriptions.push({
      stop,
      emit: (value) => act(() => callback(codec(value))),
    });
    if (address in initial) callback(codec(initial[address]));
    return stop;
  });
  votingFor.key = (address, trackId) => `${address}:${trackId}`;
  api = { rpc: {}, query: { convictionVoting: { votingFor } } };
  return { votingFor, subscriptions };
}

function Probe({ track, index, address }) {
  state = useVote(track, index, address);
  return null;
}
async function show(address = "A", track = 0, index = 0) {
  await act(async () => root.render(<Probe {...{ address, track, index }} />));
  vi.runOnlyPendingTimers();
}

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.useFakeTimers();
  root = createRoot(document.createElement("div"));
});
afterEach(() => {
  act(() => root.unmount());
  vi.runOnlyPendingTimers();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("follows the delegate's vote independently of the signer, including changes and removal", async () => {
  const { subscriptions, votingFor } = connect({
    A: delegate("B"),
    B: casting(),
  });
  await show();
  const delegating = { target: "B", conviction: 2, balance: 10 };
  expect(state).toEqual({
    vote: { delegating },
    isLoaded: true,
    isLoading: false,
  });
  const [self, target] = subscriptions;
  target?.emit(
    casting([
      [0, aye],
      [1, nay],
    ]),
  );
  expect(state.vote.delegating).toEqual({
    ...delegating,
    voted: true,
    aye: true,
  });
  await show("A", 0, 1);
  expect(state.vote.delegating.aye).toBe(false);
  target.emit(casting([[1, { split: { aye: 1, nay: 1 } }]]));
  expect(state.vote).toEqual({ delegating });
  target.emit(casting([[1, aye]]));
  target.emit(casting());
  expect(state.vote).toEqual({ delegating });
  expect(votingFor.mock.calls).toEqual([
    ["A", 0, expect.any(Function)],
    ["B", 0, expect.any(Function)],
  ]);
  self.emit(casting([[1, nay]]));
  vi.runOnlyPendingTimers();
  expect(target.stop).toHaveBeenCalledOnce();
  expect(state.vote).toEqual({ ...nay, delegations: { votes: 7 } });
});

it("drops stale data on delegate, signer, track and node switches", async () => {
  const { subscriptions } = connect({
    A: delegate("B"),
    B: casting([[0, aye]]),
  });
  await show();
  const [self, first] = subscriptions;
  await act(async () => self.emit(delegate("C")));
  expect(state.isLoaded).toBe(false);
  expect(state.isLoading).toBe(true);
  expect(state.vote).toBeNull();
  subscriptions[2].emit(casting([[0, nay]]));
  first.emit(casting([[0, aye]]));
  expect(state.vote.delegating).toMatchObject({ target: "C", aye: false });
  await show("D");
  expect(state.isLoaded).toBe(false);
  subscriptions[3].emit(casting([[0, nay]]));
  await show("D", 2);
  expect(state.vote).toBeNull();
  subscriptions[4].emit(casting());
  expect(state.vote).toEqual({ delegations: { votes: 7 } });
  const other = connect();
  await show("D", 2);
  expect(state.isLoaded).toBe(false);
  other.subscriptions[0].emit(casting([[0, aye]]));
  for (const sub of subscriptions) {
    expect(sub.stop).toHaveBeenCalledOnce();
    sub.emit(casting([[0, nay]]));
  }
  expect(state.vote.standard).toEqual(aye.standard);
  await show(null);
  expect(state.isLoaded).toBe(false);
  expect(other.subscriptions[0].stop).toHaveBeenCalledOnce();
  await show("D", null);
  expect(other.votingFor).toHaveBeenCalledOnce();
});

it.each(["self", "target"])(
  "releases a late %s handle after the popup closes",
  async (source) => {
    const { votingFor, subscriptions } = connect();
    const pending = Promise.withResolvers();
    const stop = vi.fn();
    if (source === "target") await show();
    votingFor.mockImplementationOnce(async (address, trackId, callback) =>
      callback ? pending.promise : codec(casting()),
    );
    if (source === "target") subscriptions[0].emit(delegate("B"));
    else await show();
    act(() => root.render(null));
    vi.runOnlyPendingTimers();
    await act(async () => pending.resolve(stop));
    expect(stop).toHaveBeenCalledOnce();
  },
);

it("keeps the post-transaction direct vote lookup a one-shot read", async () => {
  const { votingFor } = connect({ A: casting([[0, aye]]) });
  expect(await getReferendaDirectVote(api, "A", 0, 0)).toEqual({
    vote: aye,
    delegations: 7,
  });
  expect(votingFor).toHaveBeenCalledWith("A", 0);
});
