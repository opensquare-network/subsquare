import { DemocracyReferendumTag } from "next-common/components/tags/state/democracy";
import { expect, it, vi } from "vitest";
import {
  getDemocracyVoteInfo,
  getIndexedReferendumStatus,
} from "../referendum";
import { getDemocracyStateArgs } from "../result";
import { getReferendumTimeline } from "./timeline";
import { democracyReferendumResource } from "./postResource";
import getReferendumTime from "next-common/utils/referendumTime";

vi.mock("next-common/components/tooltip", () => ({
  default: ({ children }) => children,
}));

it.each(["Cancelled", "Canceled", "Removed"])(
  "ends %s voting without reporting a rejection",
  (state) => {
    const data = {
      state: { state },
      info: { ongoing: { tally: {} } },
      isFinal: true,
    };
    expect(getDemocracyVoteInfo(data)).toMatchObject({
      voteFinished: true,
      approved: undefined,
      awaitingExecution: false,
    });
  },
);

it.each([
  { isVoteFinished: true },
  { isFinal: true },
  { info: { finished: { approved: false } } },
  { state: { name: "Finished" } },
  { timeline: [{ name: "NotPassed" }] },
])("recognizes a closed vote from %j", (data) => {
  expect(getDemocracyVoteInfo(data).voteFinished).toBe(true);
});

it("keeps approved votes distinct from pending execution and preserves height zero", () => {
  const data = {
    state: { state: "Passed" },
    timeline: [{ name: "Passed", indexer: { blockHeight: 0 } }],
    willExecuteAt: 32,
    isFinal: false,
  };
  expect(getDemocracyVoteInfo(data)).toMatchObject({
    voteFinished: true,
    approved: true,
    voteFinishedHeight: 0,
    awaitingExecution: true,
  });
  expect(
    getDemocracyVoteInfo({ ...data, isFinal: true }).awaitingExecution,
  ).toBe(false);
});

it.each(["Executed", "PreimageInvalid", "PreimageMissing"])(
  "ends execution on %s even without a final flag",
  (state) => {
    expect(
      getDemocracyVoteInfo({
        state: { state },
        isFinal: false,
        info: { finished: { approved: true, end: 40 } },
        willExecuteAt: 55,
      }),
    ).toMatchObject({
      voteFinished: true,
      voteFinishedHeight: 40,
      approved: true,
      awaitingExecution: false,
    });
  },
);

it("uses the indexed tally ahead of an outdated status and keeps the threshold", () => {
  const status = { threshold: "SimpleMajority", tally: { ayes: 1 } };
  expect(getIndexedReferendumStatus({ status, tally: { ayes: 2 } })).toEqual({
    threshold: "SimpleMajority",
    tally: { ayes: 2 },
  });
  expect(getIndexedReferendumStatus({ info: { ongoing: status } })).toEqual(
    status,
  );
  expect(getIndexedReferendumStatus({ meta: status })).toEqual(status);
});

it.each([
  [true, true],
  [false, false],
  [{ ok: null }, true],
  [{ err: "BadOrigin" }, false],
])("handles execution result %j in both event formats", (result, isOk) => {
  expect(
    getDemocracyStateArgs({ state: "Executed", data: [0, result] }),
  ).toEqual({ isOk });
  const execution = {
    name: "Executed",
    args: { result },
    indexer: { blockTime: 20 },
  };
  const timeline = Object.freeze([
    execution,
    { method: "Passed", indexer: { blockTime: 10 } },
  ]);
  expect(getDemocracyStateArgs({ state: "Executed" }, timeline)).toEqual({
    isOk,
  });
  const rows = getReferendumTimeline(timeline);
  if (typeof result === "boolean")
    expect(rows[1].data.result).toBe(String(result));
  expect(rows[1].status).toEqual({
    value: "Executed",
    Tag: DemocracyReferendumTag,
    args: { isOk },
  });
  expect(timeline[0]).toBe(execution);
  expect(getDemocracyVoteInfo({ timeline }).approved).toBe(true);
});

it("does not invent an execution result or end time for incomplete history", () => {
  const state = { state: "Executed", data: [0, null] };
  expect(getDemocracyStateArgs(state, [{ method: "Executed" }])).toBeNull();
  expect(getReferendumTime({ state }, {}, 6000, 100).endTime).toBeUndefined();
  expect(getReferendumTimeline([null, { method: "Executed" }])).toEqual([]);
});

it("does not estimate execution after a rejection and uses recorded times for passed votes", () => {
  const indexer = { blockTime: 500, blockHeight: 20 };
  const rejected = {
    state: { state: "NotPassed" },
    timeline: [{ name: "NotPassed", indexer }],
  };
  const passed = {
    state: { state: "Passed" },
    timeline: [{ method: "Passed", indexer }],
    willExecuteAt: 30,
  };
  expect(getReferendumTime(rejected, { delay: 10 }, 6000, 100)).toEqual({
    endTime: 500,
    delayTime: undefined,
  });
  expect(getReferendumTime(passed, { delay: 10 }, 6000, 100)).toEqual({
    endTime: 500,
    delayTime: 60500,
    isDelayEstimated: true,
  });
  expect(
    getReferendumTime(
      {
        ...passed,
        timeline: [
          ...passed.timeline,
          { name: "Executed", indexer: { blockTime: 700 } },
        ],
      },
      {},
      6000,
      100,
    ).delayTime,
  ).toBe(700);
  expect(getReferendumTime({}, { end: 103, delay: 5 }, 6000, 100, 500)).toEqual(
    {
      endTime: 18500,
      delayTime: 48500,
      isDelayEstimated: true,
      isEndEstimated: true,
    },
  );
});

it("keeps zero in breadcrumbs and share text and handles malformed titles", () => {
  const { capabilities } = democracyReferendumResource;
  const post = { onchainData: { referendumIndex: 0 }, title: "Referendum" };
  expect(capabilities.getBreadcrumbs(post).at(-1).content).toBe("#0");
  expect(capabilities.getShareText(post)).toBe(
    "[polkadot] Referendum #0:Referendum",
  );
  expect(capabilities.getTitle({ title: ["legacy"] })).toBe("--");
});
