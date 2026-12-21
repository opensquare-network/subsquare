import { describe, expect, it } from "vitest";
import { vi } from "vitest";

vi.mock("next-common/utils", () => ({}));
vi.mock("next-common/utils/bn", () => ({}));
vi.mock("next-common/utils/chain", () => ({ isKusamaChain: () => false }));
vi.mock("next-common/utils/constants", () => ({ CHAIN: "polkadot" }));
vi.mock("next-common/utils/xcm/foreignAsset", () => ({
  getForeignAssetOrigin: () => null,
}));

import { calculateMaxAmount, getPayBalance } from "./utils";

describe("swap balance limits", () => {
  it("keeps native Max below the existential deposit and fee reserve", () => {
    expect(
      calculateMaxAmount({
        balance: 100n,
        estimatedFee: 20n,
        existentialDeposit: 30n,
        isNative: true,
      }),
    ).toBe(50n);
    expect(
      calculateMaxAmount({
        balance: 50n,
        estimatedFee: 20n,
        existentialDeposit: 30n,
        isNative: true,
      }),
    ).toBe(0n);
  });

  it("keeps token Max at the exact BigInt balance and handles unavailable data", () => {
    const balance = 900719925474099312345n;
    expect(
      getPayBalance({
        amountIn: 0n,
        balance,
        estimatedFee: 20n,
        existentialDeposit: null,
        feePaidFromInput: false,
        isNative: false,
      }).maxAmount,
    ).toBe(balance);
    expect(
      getPayBalance({
        amountIn: 0n,
        balance: null,
        estimatedFee: 20n,
        existentialDeposit: 1n,
        feePaidFromInput: false,
        isNative: false,
      }).maxAmount,
    ).toBeNull();
  });
});
