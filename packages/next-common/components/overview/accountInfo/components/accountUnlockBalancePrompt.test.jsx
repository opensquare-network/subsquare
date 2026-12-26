// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import myReferendaVoting, {
  incMyReferendaVotesTrigger,
} from "next-common/store/reducers/myOnChainData/referenda/myReferendaVoting";
import useVoteBalance from "next-common/hooks/account/useVoteBalance";
import useFetchMyReferendaVoting from "next-common/components/myvotes/referenda/useFetchMyReferendaVoting";
import useSubClassLocks from "next-common/components/myvotes/referenda/useSubClassLocks";
import { useUnlockTracks } from "next-common/hooks/myOnChainData/referenda/unlockTracks";
import Prompt from "next-common/components/overview/accountInfo/components/accountUnlockBalancePrompt";
import { backendApi } from "next-common/services/nextApi";
let api, host, root, store, entries, info, target, locks, amounts;
vi.mock("next-common/context/api", () => ({ useContextApi: () => api }));
vi.mock("next-common/utils/hooks/useRealAddress", () => ({
  default: () => "Alice",
}));
vi.mock("next-common/store/reducers/chainSlice", () => ({
  convictionVotingLockPeriodSelector: () => 10,
}));
vi.mock("next-common/hooks/ahm/useAhmLatestheight", () => ({
  default: () => 105,
}));
vi.mock("next-common/context/chain", () => ({
  useChainSettings: () => ({ symbol: "DOT", decimals: 0 }),
}));
vi.mock("next-common/utils", () => ({ toPrecision: (s) => s }));
vi.mock("next-common/components/link", () => ({ default: "a" }));
vi.mock("next-common/components/scrollPrompt", () => ({
  PromptTypes: { INFO: "info", NEUTRAL: "neutral" },
  ScrollPromptItemWrapper: ({ prompt }) => prompt.message,
}));
vi.mock("next-common/components/valueDisplay", () => ({
  default: ({ value }) => String(value),
}));
vi.mock("next-common/components/common/withPallet", () => ({
  default: ({ children }) => children,
}));
vi.mock("next-common/services/nextApi", () => ({
  backendApi: { fetch: vi.fn() },
}));
const n = (i) => ({ toNumber: () => i }),
  key = (i) => ({ args: [null, n(i)] }),
  prior = [n(0), "0"];
const casting = (id, amount) => ({
  isCasting: true,
  asCasting: {
    votes: [
      [
        n(id),
        {
          isStandard: true,
          asStandard: {
            balance: amount,
            vote: { isAye: true, conviction: n(1) },
          },
        },
      ],
    ],
    delegations: { votes: 0, capital: 0 },
    prior,
  },
});
const delegation = {
  isDelegating: true,
  asDelegating: { target: "Charlie", conviction: n(2), balance: "8", prior },
};
function Full() {
  useFetchMyReferendaVoting();
  useSubClassLocks();
  const { lockedBalance, unlockBalance } = useVoteBalance();
  amounts = [
    lockedBalance.toFixed(),
    unlockBalance?.toFixed(),
    useUnlockTracks(),
  ];
  return null;
}
function show(el) {
  return act(async () => root.render(<Provider store={store}>{el}</Provider>));
}
beforeEach(() => {
  vi.stubGlobal("React", React);
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  host = document.createElement("div");
  root = createRoot(host);
  store = configureStore({ reducer: { myReferendaVoting } });
  entries = vi.fn(async () => [
    [key(1), casting(1, "10")],
    [key(2), casting(2, "20")],
    [key(3), delegation],
  ]);
  target = Object.assign(
    vi.fn(async () => casting(3, "9")),
    { entries },
  );
  locks = vi.fn(async (_, cb) => {
    cb([[n(1), "80"]]);
    return () => {};
  });
  info = vi.fn(async () => ({ toJSON: () => ({ ongoing: {} }) }));
  api = {
    query: {
      convictionVoting: { votingFor: target, classLocksFor: locks },
      referenda: { referendumInfoFor: info },
    },
  };
  backendApi.fetch.mockResolvedValue({ result: { items: [] } });
});
afterEach(() => {
  act(() => root.unmount());
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});
it("agrees with My Votes using only direct outcomes and one lock subscription for the carousel", async () => {
  await show(
    <>
      <Prompt />
      <Prompt />
      <Prompt />
    </>,
  );
  expect(entries).toHaveBeenCalledOnce();
  expect(locks).toHaveBeenCalledOnce();
  expect(target).not.toHaveBeenCalled();
  expect(info.mock.calls.map(([id]) => id)).toEqual([1, 2]);
  expect(backendApi.fetch).not.toHaveBeenCalled();
  expect(host.textContent.match(/60/g)).toHaveLength(3);
  await show(<Full />);
  expect(amounts).toEqual(["80", "60", [1]]);
});
it("keeps large class locks exact when the entire amount is still required", async () => {
  const exact = "9007199254740995";
  entries.mockResolvedValue([[key(1), casting(1, exact)]]);
  locks.mockImplementation(async (_, cb) => {
    cb([[n(1), exact]]);
    return () => {};
  });
  await show(<Full />);
  expect(amounts).toEqual([exact, "0", []]);
});
it("waits for class locks and handles a residual lock with no votes", async () => {
  entries.mockResolvedValue([]);
  locks.mockResolvedValue(vi.fn());
  await show(<Prompt />);
  expect(host.textContent).toBe("");
  await act(async () => locks.mock.calls[0][1]([[n(0), "89"]]));
  expect(host.textContent).toContain("89");
  await act(async () => locks.mock.calls[0][1]([]));
  expect(host.textContent).toBe("");
});
it("retries a failed summary once for the carousel without replacing healthy locks", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  info.mockRejectedValueOnce(new Error("offline"));
  await show(
    <>
      <Prompt />
      <Prompt />
      <Prompt />
    </>,
  );
  expect(host.querySelectorAll("button")).toHaveLength(3);
  expect(host.textContent).not.toContain("unlock,");
  await act(async () => host.querySelector("button").click());
  expect(host.textContent.match(/60/g)).toHaveLength(3);
  expect(entries).toHaveBeenCalledTimes(2);
  expect(locks).toHaveBeenCalledOnce();
  await act(async () => {
    store.dispatch(incMyReferendaVotesTrigger());
  });
  expect(entries).toHaveBeenCalledTimes(3);
  expect(locks).toHaveBeenCalledTimes(2);
});
it("does not report an amount when the lock subscription fails", async () => {
  locks.mockRejectedValueOnce(new Error("offline"));
  await show(<Prompt />);
  expect(host.textContent).toContain("Retry");
  expect(host.textContent).not.toContain("60");
  await act(async () => host.querySelector("button").click());
  expect(host.textContent).toContain("60");
  expect(entries).toHaveBeenCalledOnce();
  expect(locks).toHaveBeenCalledTimes(2);
});
it("retries both reads when the summary and class locks fail together", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  entries.mockRejectedValueOnce(new Error("offline"));
  locks.mockRejectedValueOnce(new Error("offline"));
  await show(<Prompt />);
  await act(async () => host.querySelector("button").click());
  expect(host.textContent).toContain("60");
  expect(entries).toHaveBeenCalledTimes(2);
  expect(locks).toHaveBeenCalledTimes(2);
});
it("rejects late vote data when switching nodes", async () => {
  const old = Promise.withResolvers();
  entries.mockReturnValueOnce(old.promise);
  await show(<Prompt />);
  api = { ...api };
  await show(<Prompt />);
  expect(host.textContent).toContain("60");
  await act(async () => old.resolve([[key(1), casting(1, "99")]]));
  expect(host.textContent).toContain("60");
});
