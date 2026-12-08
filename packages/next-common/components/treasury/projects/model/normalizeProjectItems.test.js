import { describe, expect, it } from "vitest";
import {
  getMultiAssetBountyFiatValue,
  getSpendFiatValues,
  normalizeBounties,
  normalizeMultiAssetBounties,
  normalizeMultiAssetChildBounties,
  normalizeProposals,
  normalizeSpends,
} from "./normalizeProjectItems";

const chainSettings = { decimals: 10, symbol: "DOT" };
const usdcAssetKind = {
  v4: {
    location: { parents: 0, interior: { here: null } },
    assetId: {
      parents: 0,
      interior: {
        x2: [{ palletInstance: 50 }, { generalIndex: 1337 }],
      },
    },
  },
};

describe("normalize project items", () => {
  it("adds project proportions and historical fiat values", () => {
    const proposals = [
      {
        proposalIndex: 12,
        dValue: "2.5",
        onchainData: {
          price: { submission: "4", current: "5", final: "6" },
        },
      },
      {
        proposalIndex: 13,
        dValue: "3",
        onchainData: { price: { submission: "2", current: "7" } },
      },
    ];

    expect(
      normalizeProposals(proposals, [{ id: 12, proportion: 0.4 }]),
    ).toEqual([
      {
        ...proposals[0],
        proportion: 0.4,
        fiatAtSubmission: "10.00",
        fiatAtFinal: "15.00",
      },
      {
        ...proposals[1],
        proportion: 1,
        fiatAtSubmission: "6.00",
        fiatAtFinal: "21.00",
      },
    ]);
  });

  it("uses each treasury type's identifier", () => {
    const item = {
      bountyIndex: 7,
      dValue: "2",
      onchainData: { price: { submission: "3", final: "4" } },
    };

    expect(
      normalizeBounties([item], [{ id: 7, proportion: 0.25 }])[0],
    ).toMatchObject({ proportion: 0.25, fiatAtFinal: "8.00" });
  });
});

describe("spend fiat values", () => {
  it("converts native amounts with submission and final prices", () => {
    expect(
      getSpendFiatValues(
        {
          extracted: { assetKind: { type: "native" }, amount: "25000000000" },
          price: { submission: "4", current: "5", final: "6" },
        },
        10,
      ),
    ).toEqual({ fiatAtSubmission: "10.00", fiatAtFinal: "15.00" });
  });

  it("treats supported stablecoin amounts as fiat", () => {
    expect(
      getSpendFiatValues(
        {
          extracted: { assetKind: { symbol: "USDC" }, amount: "2500000" },
        },
        10,
      ),
    ).toEqual({ fiatAtSubmission: "2.50", fiatAtFinal: "2.50" });
  });

  it("keeps unsupported assets at zero and adds project proportion", () => {
    const spends = [
      {
        index: 9,
        onchainData: {
          extracted: { assetKind: { symbol: "UNKNOWN" }, amount: "100" },
        },
      },
    ];

    expect(
      normalizeSpends(spends, [{ id: 9, proportion: 0.5 }], 10)[0],
    ).toMatchObject({
      proportion: 0.5,
      fiatAtSubmission: "0.00",
      fiatAtFinal: "0.00",
    });
  });
});

describe("multi-asset bounty fiat values", () => {
  it("prices the native asset with its final price", () => {
    const bounty = {
      bountyIndex: 3,
      onchainData: {
        value: "25000000000",
        price: { current: "5", final: "6" },
      },
    };

    expect(getMultiAssetBountyFiatValue(bounty, chainSettings)).toBe("15.00");
    expect(
      normalizeMultiAssetBounties(
        [bounty],
        [{ id: 3, proportion: 0.2 }],
        chainSettings,
      )[0],
    ).toMatchObject({ proportion: 0.2, fiatAtFinal: "15.00" });
  });

  it("treats supported stablecoin amounts as fiat", () => {
    const bounty = {
      onchainData: {
        assetKind: usdcAssetKind,
        value: "2500000",
        price: { final: "99" },
      },
    };

    expect(getMultiAssetBountyFiatValue(bounty, chainSettings)).toBe("2.50");
  });

  it("uses child bounty indexes and defaults missing proportions", () => {
    const childBounty = {
      index: 8,
      onchainData: { value: "10000000000", price: { current: "3" } },
    };

    expect(
      normalizeMultiAssetChildBounties([childBounty], [], chainSettings)[0],
    ).toMatchObject({ proportion: 1, fiatAtFinal: "3.00" });
  });
});
