// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import useVotingFor from "next-common/context/referenda/myVote/useVotingFor";
import useSubDemocracyDelegatingWithPapi from "next-common/utils/hooks/referenda/useSubDemocracyDelegatingWithPapi";
import BlockPapi from "next-common/utils/papiUtils/blockPapi.mjs";
import useBestBountyStorage from "../treasury/bounty/useBestBountyStorage";
import useTreasuryCountdownValue from "../treasury/useTreasuryCountdownValue";

let api, blockHash, root, current;
const checkPallet = vi.fn();
vi.mock("next-common/context/papi", () => ({
  useContextPapi: () => ({ api, blockHash, checkPallet }),
  useContextPapiApi: () => api,
}));
vi.mock("next-common/context/treasury", () => ({
  useTreasuryPapiPallet: () => "Treasury",
}));

function storage() {
  let listener;
  return {
    getValue: vi.fn(),
    watchValue: vi.fn(() => ({
      subscribe(observer) {
        listener = observer;
        return { unsubscribe: vi.fn() };
      },
    })),
    emit: (value) => act(() => listener.next({ value })),
    fail: () => act(() => listener.error(Error("offline"))),
  };
}

function Probe({ address = "A", track = 0n, index = 0 }) {
  current = {
    vote: useVotingFor(address, track),
    countdown: useTreasuryCountdownValue("LastSpendPeriod"),
    bounty: useBestBountyStorage("Bounties", "Bounties", index),
    ...useSubDemocracyDelegatingWithPapi(address),
  };
  return null;
}

const empty = {
  vote: null,
  countdown: undefined,
  bounty: null,
  delegating: null,
  delegations: undefined,
  isLoading: false,
};
const render = (props) => act(async () => root.render(<Probe {...props} />));

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  root = createRoot(document.createElement("div"));
  blockHash = null;
  checkPallet.mockReturnValue(true);
  api = {
    query: {
      ConvictionVoting: { VotingFor: storage() },
      Treasury: { LastSpendPeriod: storage() },
      Bounties: { Bounties: storage() },
      Democracy: { VotingOf: storage() },
    },
  };
});
afterEach(() => {
  act(() => root.unmount());
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("distinguishes SSR, disconnected, skipped and unavailable reads", async () => {
  const connected = api;
  renderToString(<Probe />);
  expect(current).toStrictEqual(empty);
  api = null;
  await render();
  expect(current).toStrictEqual(empty);
  api = connected;
  checkPallet.mockReturnValue(false);
  await render({ address: "" });
  expect(current).toStrictEqual({ ...empty, countdown: null });
  checkPallet.mockReturnValue(true);
  delete api.query.Treasury.LastSpendPeriod.watchValue;
  await render({ address: null, index: null });
  expect(current).toStrictEqual({ ...empty, countdown: null });
  expect(api.query.Democracy.VotingOf.watchValue).not.toHaveBeenCalled();
  expect(api.query.Bounties.Bounties.watchValue).not.toHaveBeenCalled();
  expect(
    api.query.ConvictionVoting.VotingFor.watchValue,
  ).not.toHaveBeenCalled();
});

it("preserves best arguments, missing values, zero and stream errors", async () => {
  const { ConvictionVoting, Treasury, Bounties, Democracy } = api.query;
  await render();
  expect(current).toStrictEqual({ ...empty, isLoading: true });
  expect(ConvictionVoting.VotingFor.watchValue).toHaveBeenCalledWith("A", 0n, {
    at: "best",
  });
  Treasury.LastSpendPeriod.emit(undefined);
  expect(current.countdown).toBeNull();
  Treasury.LastSpendPeriod.emit(0);
  Bounties.Bounties.emit(0);
  ConvictionVoting.VotingFor.emit("aye");
  Democracy.VotingOf.emit({ type: "Direct", value: { delegations: 3n } });
  expect(current).toStrictEqual({
    ...empty,
    vote: "aye",
    countdown: 0,
    bounty: 0,
    delegations: 3n,
  });
  Treasury.LastSpendPeriod.fail();
  Bounties.Bounties.fail();
  ConvictionVoting.VotingFor.fail();
  Democracy.VotingOf.fail();
  expect(current).toStrictEqual(empty);
});

it("shares equivalent bounty keys and separates different key types", async () => {
  const storage = api.query.Bounties.Bounties;
  await act(async () =>
    root.render(
      <>
        <Probe index={{ id: [0], asset: 1 }} />
        <Probe index={{ id: [0], asset: 1 }} />
      </>,
    ),
  );
  expect(storage.watchValue).toHaveBeenCalledExactlyOnceWith(
    { id: [0], asset: 1 },
    { at: "best" },
  );
  storage.emit("first");
  await render({ index: { asset: 1, id: [0] } });
  expect(current.bounty).toBe("first");
  await render({ index: { asset: 1, id: ["0"] } });
  expect(current.bounty).toBeNull();
  expect(storage.watchValue).toHaveBeenCalledTimes(2);
});

it("keeps nested bigint keys distinct from strings in the same tuple", async () => {
  const storage = api.query.Bounties.Bounties;
  await render({ index: { id: [0n, "0"] } });
  storage.emit("first");
  await render({ index: { id: ["0", 0n] } });
  expect(current.bounty).toBeNull();
  expect(storage.watchValue.mock.calls).toEqual([
    [{ id: [0n, "0"] }, { at: "best" }],
    [{ id: ["0", 0n] }, { at: "best" }],
  ]);
});

it("uses only the bound hash and never reads historical bounty actions", async () => {
  const { ConvictionVoting, Treasury, Bounties, Democracy } = api.query;
  const target = { target: "B", delegations: 1n };
  Democracy.VotingOf.getValue.mockResolvedValue({
    type: "Delegating",
    value: target,
  });
  ConvictionVoting.VotingFor.getValue.mockResolvedValue("nay");
  blockHash = "0x1234";
  api = new BlockPapi(api, blockHash);
  await render();
  expect(Treasury.LastSpendPeriod.getValue).toHaveBeenCalledExactlyOnceWith({
    at: blockHash,
  });
  expect(current).toStrictEqual({
    ...empty,
    vote: "nay",
    countdown: null,
    delegating: target,
    delegations: 1n,
  });
  expect(Bounties.Bounties.getValue).not.toHaveBeenCalled();
  expect(Bounties.Bounties.watchValue).not.toHaveBeenCalled();
});

it("ends loading but leaves the countdown unknown on a rejected read", async () => {
  const error = Error("pruned");
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  api.query.Treasury.LastSpendPeriod.getValue.mockRejectedValue(error);
  api.query.Democracy.VotingOf.getValue.mockRejectedValue(error);
  blockHash = "0x1234";
  api = new BlockPapi(api, blockHash);
  await render();
  expect(current).toStrictEqual(empty);
  expect(log).toHaveBeenCalledWith("Failed to start subscription", error);
});
