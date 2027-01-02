import { describe, expect, it } from "vitest";
import compactTrackDetails from "./compactTrackDetails";

describe("compactTrackDetails", () => {
  it("keeps consumed fields and drops unused track payload fields", () => {
    const input = [
      {
        _id: "mongo-id",
        id: 0,
        name: "root",
        originalName: "root\u0000\u0000",
        description: "General network-improvements",
        origins: { system: "Root" },
        origin: "Root",
        isActive: false,
        activeCount: 0,
        maxDeciding: 1,
        preparePeriod: 1200,
        decisionPeriod: 403200,
        confirmPeriod: 14400,
        minEnactmentPeriod: 14400,
        decisionDeposit: "1000000000000000",
        minApproval: { reciprocal: { factor: 1 } },
        minSupport: { linearDecreasing: { length: 1 } },
        unknownField: "drop",
      },
    ];

    const result = compactTrackDetails(input);

    expect(result).toEqual([
      {
        id: 0,
        name: "root",
        description: "General network-improvements",
        origins: { system: "Root" },
        origin: "Root",
        isActive: false,
        activeCount: 0,
        maxDeciding: 1,
        preparePeriod: 1200,
        decisionPeriod: 403200,
        confirmPeriod: 14400,
        minEnactmentPeriod: 14400,
        decisionDeposit: "1000000000000000",
      },
    ]);
    expect(result[0]).not.toBe(input[0]);
    expect(input[0].minApproval).toBeDefined();
  });

  it("handles missing and non-array values without changing loading/error fallbacks", () => {
    expect(compactTrackDetails(null)).toBeNull();
    expect(compactTrackDetails(undefined)).toBeNull();
    expect(compactTrackDetails([])).toEqual([]);
    expect(compactTrackDetails({ error: true })).toEqual({ error: true });
  });
});
