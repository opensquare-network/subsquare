import { describe, expect, it } from "vitest";
import { getMotionMembersSnapshot } from "./snapshot";

describe("getMotionMembersSnapshot", () => {
  it("uses the end block for an ended motion", () => {
    const endIndexer = { blockHash: "0xend", blockHeight: 30 };
    const motion = {
      indexer: { blockHash: "0xstart", blockHeight: 10 },
      state: { state: "Executed", indexer: endIndexer },
    };

    expect(getMotionMembersSnapshot(motion)).toEqual({
      indexer: endIndexer,
      historical: true,
      snapshot: "end",
    });
  });

  it("falls back to the proposal block when the end block is unavailable", () => {
    const startIndexer = { blockHash: "0xstart", blockHeight: 10 };
    const motion = {
      indexer: startIndexer,
      state: { state: "Closed", indexer: { blockTime: 123 } },
    };

    expect(getMotionMembersSnapshot(motion)).toEqual({
      indexer: startIndexer,
      historical: true,
      snapshot: "start",
    });
  });

  it("uses current membership for an ongoing motion", () => {
    const motion = {
      indexer: { blockHash: "0xstart", blockHeight: 10 },
      state: { state: "Proposed" },
    };

    expect(getMotionMembersSnapshot(motion)).toEqual({
      indexer: null,
      historical: false,
      snapshot: "current",
    });
  });
});
