import { expect, it } from "vitest";
import getSimaProposalApiPath from "./getDetailPageCategoryFromPostType";

it.each([
  ["referendaReferendum", "referenda"],
  ["fellowshipReferendum", "fellowship/referenda"],
  ["treasuryProposal", "treasury/proposals"],
  ["treasurySpend", "treasury/spends"],
  ["fellowshipTreasurySpend", "fellowship/treasury/spends"],
  ["motion", "council/motions"],
  ["techCommMotion", "techcomm/proposals"],
  ["communityMotion", "community-council/motions"],
  ["communityTreasuryProposal", "community-treasury/proposals"],
  ["multiAssetBounty", "treasury/multi-asset-bounties"],
  ["multiAssetChildBounty", "treasury/multi-asset-child-bounties"],
])("routes %s to the SIMA %s API", (postType, path) => {
  expect(getSimaProposalApiPath({ refToPost: { postType } })).toBe(path);
});

it.each([
  [
    { externalProposalHash: "0xabc", proposalIndex: 0, referendumIndex: 0 },
    "democracy/externals",
  ],
  [
    { externalProposalHash: "", proposalIndex: 0, referendumIndex: 3 },
    "democracy/proposals",
  ],
  [{ proposalIndex: null, referendumIndex: 0 }, "democracy/referenda"],
])("resolves Democracy identifiers %j in priority order", (fields, path) => {
  const refToPost = { postType: "democracy", ...fields };
  expect(getSimaProposalApiPath({ refToPost })).toBe(path);
});

it.each([
  [undefined, "undefined"],
  [{ postType: "post" }, "post"],
  [{ postType: "unknown" }, "unknown"],
  [{ postType: "democracy" }, "democracy"],
  [
    { postType: "democracy", proposalIndex: null, referendumIndex: null },
    "democracy",
  ],
])("rejects unsupported or incomplete references %j", (refToPost, type) => {
  expect(() => getSimaProposalApiPath({ refToPost })).toThrow(
    new Error(`Unknown post type: ${type}`),
  );
});
