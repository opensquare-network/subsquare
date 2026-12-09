import { describe, expect, it } from "vitest";
import { filterBeneficiaries, getBeneficiaryTagOptions } from "./model";

const beneficiaries = [
  {
    address: "1AlphaAddress",
    identity: "OpenSquare",
    tags: ["infrastructure", "governance"],
  },
  {
    address: "1BetaAddress",
    identity: "Web3 Foundation",
    tags: ["governance"],
  },
];

describe("beneficiaries filters", () => {
  it("builds sorted unique tag options", () => {
    expect(getBeneficiaryTagOptions(beneficiaries)).toEqual([
      { value: "", label: "All Tags" },
      { value: "governance", label: "governance" },
      { value: "infrastructure", label: "infrastructure" },
    ]);
  });

  it("filters by tag", () => {
    expect(filterBeneficiaries(beneficiaries, { tag: "infrastructure" })).toEqual([
      beneficiaries[0],
    ]);
  });

  it("combines tag and identity filters", () => {
    expect(
      filterBeneficiaries(beneficiaries, {
        tag: "governance",
        search: "opensquare",
      }),
    ).toEqual([beneficiaries[0]]);
  });

  it.each(["alphaaddress", " OPENSQUARE ", "web3 foundation"])(
    "filters by address or identity with %s",
    (search) => {
      expect(filterBeneficiaries(beneficiaries, { search })).toHaveLength(1);
    },
  );
});
