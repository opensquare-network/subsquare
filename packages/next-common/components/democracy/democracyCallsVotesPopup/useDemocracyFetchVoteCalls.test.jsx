// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { backendApi } from "next-common/services/nextApi";
import useDemocracyFetchVoteCalls from "./useDemocracyFetchVoteCalls";

vi.mock("next-common/services/nextApi", () => ({
  backendApi: { fetch: vi.fn() },
}));

const aye = {
  isStandard: true,
  voter: "Alice",
  vote: { balance: "100", vote: { isAye: true, conviction: 3 } },
};
const nay = {
  isStandard: true,
  voter: "Bob",
  vote: { balance: "20", vote: { isAye: false, conviction: 1 } },
};
const empty = { allAye: [], allNay: [], isLoading: false, failed: false };

let root, current;
function Probe({ index }) {
  current = useDemocracyFetchVoteCalls(index);
  return null;
}

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  root = createRoot(document.createElement("div"));
});

afterEach(() => {
  act(() => root.unmount());
  vi.resetAllMocks();
  vi.unstubAllGlobals();
});

async function render(index) {
  await act(async () => root.render(<Probe index={index} />));
}

it("waits for an index and fetches once for referendum zero", async () => {
  await render(undefined);
  await render(null);
  expect(current).toEqual(empty);
  expect(backendApi.fetch).not.toHaveBeenCalled();

  const pending = Promise.withResolvers();
  backendApi.fetch.mockReturnValueOnce(pending.promise);
  await render(0);
  await render(0);
  expect(backendApi.fetch).toHaveBeenCalledExactlyOnceWith(
    "democracy/referendums/0/vote-calls",
    {},
    { signal: expect.any(AbortSignal) },
  );
  expect(current).toEqual({ ...empty, isLoading: true });
  await act(async () => pending.resolve({ result: [] }));
  expect(current).toEqual(empty);
});

it("keeps standard calls intact and splits both balances in call order", async () => {
  const split = {
    voter: "Charlie",
    indexer: { blockTime: 42 },
    isSplit: true,
    vote: { aye: "0", nay: "9007199254740993" },
  };
  backendApi.fetch.mockResolvedValueOnce({
    result: [aye, split, { isSplitAbstain: true }, nay],
  });
  await render(12);
  expect(current).toEqual({
    ...empty,
    allAye: [
      aye,
      { ...split, vote: { balance: "0", vote: { conviction: 0 } } },
    ],
    allNay: [
      {
        ...split,
        vote: { balance: "9007199254740993", vote: { conviction: 0 } },
      },
      nay,
    ],
  });
  expect(current.allAye[0]).toBe(aye);
  expect(current.allNay[1]).toBe(nay);
});

it("hides old votes on navigation and ignores a late response after returning", async () => {
  const stale = Promise.withResolvers();
  const latest = Promise.withResolvers();
  backendApi.fetch
    .mockResolvedValueOnce({ result: [aye] })
    .mockReturnValueOnce(stale.promise)
    .mockReturnValueOnce(latest.promise);
  await render(1);
  expect(current.allAye).toEqual([aye]);
  await render(2);
  expect(current).toEqual({ ...empty, isLoading: true });
  await render(1);
  expect(current).toEqual({ ...empty, isLoading: true });
  expect(backendApi.fetch.mock.calls[1][2].signal.aborted).toBe(true);
  await act(async () => latest.resolve({ result: [nay] }));
  await act(async () => stale.resolve({ result: [aye] }));
  expect(current).toEqual({ ...empty, allNay: [nay] });
});

it("aborts on close and makes a fresh request when the popup reopens", async () => {
  const pending = Promise.withResolvers();
  backendApi.fetch
    .mockReturnValueOnce(pending.promise)
    .mockResolvedValueOnce({ result: [aye] });
  await render(3);
  await act(async () => root.render(null));
  expect(backendApi.fetch.mock.calls[0][2].signal.aborted).toBe(true);
  await render(3);
  await act(async () => pending.resolve({ result: [nay] }));
  expect(current).toEqual({ ...empty, allAye: [aye] });
});

it("clears votes and ends loading for API errors, malformed data and rejections", async () => {
  backendApi.fetch
    .mockResolvedValueOnce({ result: [aye] })
    .mockResolvedValueOnce({ error: { message: "Unavailable" } })
    .mockResolvedValueOnce({ result: {} })
    .mockRejectedValueOnce(new Error("Offline"));
  await render(1);
  expect(current.allAye).toEqual([aye]);
  for (const index of [2, 3, 4]) {
    await render(index);
    expect(current).toEqual({ ...empty, failed: true });
  }
});
