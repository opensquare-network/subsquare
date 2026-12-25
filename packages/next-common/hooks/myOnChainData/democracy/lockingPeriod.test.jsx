import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import { expect, it, vi } from "vitest";
import chain, {
  setDemocracyLockPeriod,
  setConvictionVotingLockPeriod,
  setLatestHeight,
} from "next-common/store/reducers/chainSlice";
import myDemocracyVoting, {
  setVotingResult,
} from "next-common/store/reducers/myOnChainData/democracy/myDemocracyVoting";
import useDelegatedVoteLock from "next-common/components/myvotes/democracy/delegatedVotes/useDelegatedVoteLock";
import useDemocracyVoteExpiredReferenda from "./expiredReferenda";
import { useDemocracyLockRequired } from "./lockRequired";

vi.mock("next-common/utils/consts/settings", () => ({
  default: () => ({ blockTime: 6000 }),
}));
vi.mock("next-common/utils/constants", () => ({ defaultBlockTime: 6000 }));
vi.mock("next-common/hooks/scanHeight", () => ({ useScanHeight: () => 0 }));

function read({
  at = 119,
  period = 10,
  approved = true,
  aye = true,
  conviction = 2,
  status = "ready",
} = {}) {
  const store = configureStore({
    reducer: { chain, myDemocracyVoting },
    preloadedState: { chain: { blockTime: 6000 } },
  });
  store.dispatch(setLatestHeight(at));
  store.dispatch(setConvictionVotingLockPeriod(99));
  if (period != null) store.dispatch(setDemocracyLockPeriod(period));

  const vote = { isStandard: true, balance: "80", aye, conviction };
  const referendumInfo = { finished: { approved, end: 100 } };
  store.dispatch(
    setVotingResult({
      status,
      voting: {
        prior: { balance: "0", unlockAt: 0 },
        votes: [{ referendumIndex: 0, vote, referendumInfo }],
      },
    }),
  );

  let result;
  function Reader() {
    const delegated = useDelegatedVoteLock(referendumInfo, vote, vote);
    result = {
      required: useDemocracyLockRequired(),
      expired: useDemocracyVoteExpiredReferenda(),
      delegatedEnd: delegated?.lockEnd,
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

it.each([true, false])(
  "uses the same Democracy period for direct and delegated votes when approved is %s",
  (approved) => {
    const winning = { approved, aye: approved };
    expect(read(winning)).toEqual({
      required: "80",
      expired: [],
      delegatedEnd: 120,
    });
    expect(read({ ...winning, at: 120 })).toEqual({
      required: "0",
      expired: [0],
      delegatedEnd: 120,
    });
  },
);

it("waits for the Democracy constant even when OpenGov is ready", () => {
  expect(read({ period: null })).toEqual({
    required: null,
    expired: [],
    delegatedEnd: undefined,
  });
});

it.each([{ period: 0 }, { conviction: 0 }, { aye: false }])(
  "recognizes immediately expired votes for %o",
  (options) => {
    expect(read(options)).toMatchObject({ required: "0", expired: [0] });
  },
);

it.each(["loading", "subscriptionFailed", "detailsFailed"])(
  "withholds unlocks and expired votes while status is %s",
  (status) => {
    expect(read({ at: 130, status })).toMatchObject({
      required: null,
      expired: [],
    });
  },
);
it("continues to use confirmed locks when title lookup fails", () => {
  expect(read({ at: 130, status: "postsFailed" })).toMatchObject({
    required: "0",
    expired: [0],
  });
});
