import { describe, expect, it } from "vitest";
import { getTipperMembersSnapshot } from "./snapshot";

describe("getTipperMembersSnapshot", () => {
  it("uses the terminal event block for a finished tip", () => {
    const endIndexer = { blockHash: "0xend", blockHeight: 30 };
    const tip = {
      indexer: { blockHash: "0xstart", blockHeight: 10 },
      timeline: [{ method: "TipClosed", indexer: endIndexer }],
    };

    expect(getTipperMembersSnapshot(tip, true)).toEqual({
      indexer: endIndexer,
      historical: true,
      snapshot: "end",
    });
  });

  it("falls back to the creation block when the terminal block is unavailable", () => {
    const startIndexer = { blockHash: "0xstart", blockHeight: 10 };
    const tip = {
      indexer: startIndexer,
      timeline: [{ method: "TipClosed", indexer: { blockTime: 123 } }],
    };

    expect(getTipperMembersSnapshot(tip, true)).toEqual({
      indexer: startIndexer,
      historical: true,
      snapshot: "start",
    });
  });

  it("uses current membership for an ongoing tip", () => {
    expect(getTipperMembersSnapshot({}, false)).toEqual({
      indexer: null,
      historical: false,
      snapshot: "current",
    });
  });
});
