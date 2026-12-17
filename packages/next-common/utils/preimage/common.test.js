import { describe, expect, it } from "vitest";
import { BN } from "@polkadot/util";
import {
  convertPapiDepositTuple,
  toPreimageLength,
} from "./common";

describe("toPreimageLength", () => {
  it("unwraps Maybe values and parses numbers", () => {
    expect(toPreimageLength({ type: "Some", value: 12 })).toEqual(new BN(12));
    expect(toPreimageLength({ type: "None" })).toBeNull();
    expect(toPreimageLength(null)).toBeNull();
  });

  it("keeps BN values as they are", () => {
    const value = new BN(34);
    expect(toPreimageLength(value)).toBe(value);
  });
});

describe("convertPapiDepositTuple", () => {
  it("converts an unwrapped PAPI tuple", () => {
    const who = { toString: () => "15address" };
    expect(convertPapiDepositTuple([who, "100"])).toEqual({
      amount: "100",
      who: "15address",
    });
  });

  it("unwraps Maybe tuples and handles None", () => {
    const who = { toString: () => "15address" };
    expect(
      convertPapiDepositTuple({ type: "Some", value: [who, "5"] }),
    ).toEqual({
      amount: "5",
      who: "15address",
    });
    expect(convertPapiDepositTuple({ type: "None" })).toBeUndefined();
  });
});
