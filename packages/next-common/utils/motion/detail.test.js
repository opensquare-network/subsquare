import { expect, it } from "vitest";
import { getMotionDetailId } from "./id";
import isMotionEnded, { getMotionStatus } from "./isMotionEnded";
import { foldMotionVotes } from "./timeline";
import { getMotionDetailConfig } from "./detailConfig";
import createMotionPostResource from "./postResource";

const resource = createMotionPostResource(getMotionDetailConfig("council"));
const objectId = "631b005926905684f9e8b850";
it.each([
  [{ height: 0, hash: "0xabc", motionIndex: 0 }, "0_0xabc"],
  [
    { onchainData: { hash: "0xabc", indexer: { blockHeight: 42 } } },
    "42_0xabc",
  ],
  [{ _id: objectId, hash: "0xabc" }, objectId],
  [{ motionIndex: 0 }, "0"],
  [{ onchainData: { index: 0 } }, "0"],
  [{ hash: "0xabc" }, "0xabc"],
  [{ hash: "invalid" }, null],
  [null, null],
])("resolves a safe polling ID from %j", (post, id) =>
  expect(getMotionDetailId(post)).toBe(id),
);

it.each(["Executed", "Disapproved", "Closed", "Approved"])(
  "recognizes terminal %s with both state shapes",
  (state) => {
    expect(isMotionEnded({ state })).toBe(true);
    expect(isMotionEnded({ state: { name: state } })).toBe(true);
    expect(isMotionEnded({ state: { state }, isFinal: false })).toBe(true);
  },
);

it("derives the display state without writing to a shared snapshot", () => {
  const post = Object.freeze({
    title: [],
    state: "Voting",
    onchainData: Object.freeze({
      index: 0,
      state: { state: "Executed", data: ["0xabc", false] },
    }),
  });
  expect(getMotionStatus(post)).toBe("Executed");
  expect(resource.capabilities.getBreadcrumbs(post)[1].path).toBe(
    "/council/motions",
  );
  expect(resource.capabilities.getStateArgs(post)).toEqual({ isOk: false });
  expect(resource.capabilities.getTitle(post)).toBe("--");
  expect(resource.capabilities.getShareText(post)).toBe(
    "[polkadot] Council motion #0:",
  );
  expect(post).not.toHaveProperty("status");
  expect(isMotionEnded({ state: "Voting" })).toBe(false);
  expect(isMotionEnded({ state: "Voting", isFinal: true })).toBe(true);
});

it.each([
  [true, true],
  [false, false],
  [{ ok: null }, true],
  [{ err: { badOrigin: null } }, false],
])("reads historical execution result %j", (dispatchResult, isOk) => {
  const timeline = [{ method: "Executed", args: { dispatchResult } }];
  expect(
    resource.capabilities.getStateArgs({
      state: "Executed",
      onchainData: { timeline },
    }),
  ).toEqual({ isOk });
  expect(
    resource.capabilities.getStateArgs({
      onchainData: {
        state: { state: "Executed", data: ["0xabc", dispatchResult] },
      },
    }),
  ).toEqual({ isOk });
});

it("preserves row order and source history when folding a closed motion", () => {
  const rows = Object.freeze(
    ["New", "Proposed", "Voted", "Voted", "Closed", "Executed"].map(
      (method) => ({ method }),
    ),
  );
  expect(foldMotionVotes(rows)).toEqual([
    rows[0],
    rows.slice(1, 4),
    ...rows.slice(4),
  ]);
  expect(rows).toHaveLength(6);
  const active = rows.slice(0, 4);
  expect(foldMotionVotes(active)).toBe(active);
  expect(foldMotionVotes([{ method: "Closed" }])).toEqual([
    { method: "Closed" },
  ]);
});
