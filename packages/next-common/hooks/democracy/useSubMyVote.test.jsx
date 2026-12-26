// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import useVote from "./useSubMyVote";
import useVoteMarks from "next-common/components/postList/democracyReferendaPostList/useVoteMarks";

let api, root, index, current, stop, query;
vi.mock("next-common/context/api", () => ({ useContextApi: () => api }));
vi.mock("next-common/utils/hooks/useRealAddress", () => ({
  default: () => "A",
}));
vi.mock("next-common/context/post", () => ({
  useOnchainData: () => ({ referendumIndex: index }),
}));
vi.mock("next-common/utils/referendumCommon", () => ({
  Conviction: { Locked1x: 1 },
  isAye: (v) => v >= 128,
}));
const direct = (n) => ({
  toJSON: () => ({
    direct: {
      delegations: { votes: 1 },
      votes: [
        [0, { standard: { vote: 128, balance: n } }],
        [1, { split: { aye: 4, nay: 3 } }],
      ],
    },
  }),
});
const delegated = {
  toJSON: () => ({ delegating: { target: "Charlie", conviction: "Locked1x" } }),
};
function Probe({ address }) {
  current = useVote(address, index);
  return null;
}
const show = (address, id = 0) => {
  index = id;
  return act(async () => root.render(<Probe address={address} />));
};
const emit = (i, value) =>
  act(async () => {
    query.mock.calls[i][1](value);
  });
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.useFakeTimers();
  root = createRoot(document.createElement("div"));
  stop = vi.fn();
  query = vi.fn().mockResolvedValue(stop);
  api = { query: { democracy: { votingOf: query } } };
});
afterEach(() => {
  act(() => root.unmount());
  vi.runOnlyPendingTimers();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});
it("hides the old signer while loading and ignores a late delegation", async () => {
  await show("A");
  await emit(0, direct(90));
  expect(current.vote.standard.balance).toBe(90);
  const late = Promise.withResolvers();
  query.mockReturnValueOnce(late.promise);
  await emit(0, delegated);
  await show("B");
  expect(current.isLoaded).toBe(false);
  expect(current.vote).toBeFalsy();
  await emit(2, direct(4));
  await act(async () => late.resolve(direct(10)));
  expect(current.vote.standard.balance).toBe(4);
  await show(null);
  expect(current.isLoaded).toBe(false);
});
it("uses the current index and distinguishes an empty vote from a pending read", async () => {
  await show("A");
  await emit(0, direct(11));
  await show("A", 1);
  expect(current.vote.split).toEqual({ aye: 4, nay: 3 });
  await show("A", 2);
  expect(current.isLoaded).toBe(true);
  expect(current.vote).toEqual({ delegations: { votes: 1 } });
  expect(query).toHaveBeenCalledOnce();
});
it("releases a late handle, even on return to the original API", async () => {
  const old = api,
    late = Promise.withResolvers();
  query.mockReturnValueOnce(late.promise);
  await show("A");
  api = { ...old };
  await show("A");
  vi.runOnlyPendingTimers();
  await act(async () => late.resolve(stop));
  expect(stop).toHaveBeenCalledOnce();
  api = old;
  await show("A");
  await emit(0, direct(4));
  expect(current.isLoaded).toBe(false);
});
it("retries only the failed lookup and discards an older target on direct voting", async () => {
  await show("A");
  query.mockRejectedValueOnce(Error("offline"));
  await emit(0, delegated);
  expect(current.status).toBe("targetFailed");
  query.mockResolvedValueOnce(direct(9));
  await act(async () => current.retry());
  expect(current.vote.delegating).toMatchObject({
    target: "Charlie",
    aye: true,
    voted: true,
    conviction: 1,
  });
  const late = Promise.withResolvers();
  query.mockReturnValueOnce(late.promise);
  await emit(0, { ...delegated });
  await emit(0, direct(2));
  await act(async () => late.resolve(direct(1)));
  expect(current.vote.standard.balance).toBe(2);
  expect(query.mock.calls.map(([who]) => who)).toEqual([
    "A",
    "Charlie",
    "Charlie",
    "Charlie",
  ]);
});
it("recovers from a rejected subscription and ignores its listener", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  query.mockRejectedValueOnce(Error("offline"));
  await show("A");
  expect(current.status).toBe("subscriptionFailed");
  await act(async () => current.retry());
  await emit(1, direct(42));
  await emit(0, direct(3));
  expect(current.vote.standard.balance).toBe(42);
});

it("recovers the list and popup together when only the list retries", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  query.mockRejectedValueOnce(Error("offline"));
  let list;
  function Readers() {
    list = useVoteMarks([{ status: "Started", referendumIndex: 1 }]);
    current = useVote("A", 1);
    return null;
  }
  await act(async () => root.render(<Readers />));
  expect(query).toHaveBeenCalledOnce();
  expect(current.status).toBe("subscriptionFailed");
  expect(list.status).toBe("subscriptionFailed");
  const staleRetry = current.retry;
  await act(async () => list.retry());
  expect(current.status).toBeUndefined();
  expect(current.isLoaded).toBe(false);
  await emit(1, {
    ...direct(11),
    isDirect: true,
    asDirect: {
      delegations: { votes: 1 },
      votes: [
        [{ toNumber: () => 1 }, { isSplit: true, asSplit: { aye: 4, nay: 3 } }],
      ],
    },
  });
  await act(async () => staleRetry());
  expect(current.vote.split).toEqual({ aye: 4, nay: 3 });
  expect(list.marks.get(1).vote.ayeBalance).toBe("4");
  expect(query).toHaveBeenCalledTimes(2);
});

it("can still retry an undecodable value and releases the old handle", async () => {
  await show("A");
  await emit(0, { toJSON: () => null });
  expect(current.status).toBe("subscriptionFailed");
  await act(async () => current.retry());
  expect(stop).toHaveBeenCalledOnce();
  await emit(1, direct(42));
  await emit(0, direct(3));
  expect(current.vote.standard.balance).toBe(42);
});
