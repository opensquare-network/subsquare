import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import { expect, it, vi } from "vitest";
import chain, {
  setConvictionVotingLockPeriod,
} from "next-common/store/reducers/chainSlice";
import myReferendaVoting, {
  setClassLocksState,
  setVotingState,
} from "next-common/store/reducers/myOnChainData/referenda/myReferendaVoting";
import useVoteBalance from "next-common/hooks/account/useVoteBalance";
import { useUnlockTracks } from "./unlockTracks";
import { useVoteExpiredReferenda } from "./voteExpiredReferenda";

vi.mock("next-common/utils/consts/settings", () => ({
  default: () => ({ blockTime: 6000 }),
}));
vi.mock("next-common/utils/constants", () => ({ defaultBlockTime: 6000 }));
vi.mock("next-common/hooks/ahm/useAhmLatestheight", () => ({
  default: () => height,
}));

let height;
const expired = [{ trackId: 1, referendumIndex: 0 }];

function read({
  period = 10,
  status = "ready",
  at = 119,
  aye = true,
  outcome = "approved",
  conviction = 2,
} = {}) {
  height = at;
  const store = configureStore({
    reducer: { chain, myReferendaVoting },
  });
  store.dispatch(setConvictionVotingLockPeriod(period));
  const vote = { isStandard: true, aye, balance: "80", conviction };
  const votes = [
    {
      referendumIndex: 0,
      trackId: 1,
      referendumInfo: { [outcome]: [100] },
      vote,
    },
  ];
  store.dispatch(
    setVotingState({
      status,
      voting: [{ trackId: 1, prior: { balance: "0", unlockAt: 0 }, votes }],
    }),
  );
  store.dispatch(
    setClassLocksState({
      status: "ready",
      classLocks: [{ trackId: 1, locked: "80" }],
    }),
  );
  let result;
  function Reader() {
    const { lockedBalance, unlockBalance } = useVoteBalance();
    result = {
      locked: lockedBalance.toString(),
      available: unlockBalance?.toString(),
      tracks: useUnlockTracks(),
      expired: useVoteExpiredReferenda(),
    };
    return null;
  }
  renderToStaticMarkup(
    <Provider store={store}>
      <Reader />
    </Provider>,
  );
  return result;
}

const locked = { locked: "80", available: "0", tracks: [], expired: [] };
const unlocked = { locked: "80", available: "80", tracks: [1], expired };

it.each([
  [true, "approved"],
  [false, "rejected"],
])(
  "keeps winning votes locked through the last block (%s, %s)",
  (aye, outcome) => {
    expect(read({ aye, outcome })).toEqual(locked);
    expect(read({ aye, outcome, at: 120 })).toEqual(unlocked);
  },
);

it("keeps losing votes and zero periods immediately eligible", () => {
  expect(read({ aye: false })).toEqual(unlocked);
  expect(read({ conviction: 0 })).toEqual(unlocked);
  expect(read({ period: 0 })).toEqual(unlocked);
});

it("keeps ongoing votes locked", () =>
  expect(read({ outcome: "ongoing" })).toEqual(locked));

it("uses the chain period on Overview before visiting My Votes", () => {
  expect(read({ period: 11, at: 120 })).toEqual(locked);
  expect(read({ period: 11, at: 122 })).toEqual(unlocked);
});

it("does not offer unlocks or expired votes before the constant arrives", () => {
  expect(read({ period: null })).toEqual({ ...locked, available: undefined });
});

it("withholds actions during partial results but accepts missing titles", () => {
  expect(read({ at: 120, status: "partial" })).toEqual({
    ...locked,
    available: undefined,
  });
  expect(read({ at: 120, status: "postsFailed" })).toEqual(unlocked);
});
