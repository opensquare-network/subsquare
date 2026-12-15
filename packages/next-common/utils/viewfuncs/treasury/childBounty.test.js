import { expect, it } from "vitest";
import {
  getChildBountyDetailId,
  getChildBountyDisplayIndex,
  getChildBountyIndex,
  parseChildBountyId,
} from "./childBounty";

const post = { parentBountyId: 0, index: 0, indexer: { blockHeight: 42 } };

it("uses short links but polls by height to distinguish reused child IDs", () => {
  expect(getChildBountyIndex(post)).toBe("0_0");
  expect(getChildBountyDetailId(post)).toBe("0_0_42");
  expect(parseChildBountyId("0_0_42")).toEqual({
    parentBountyId: 0,
    index: 0,
    blockHeight: 42,
  });
});

it("keeps links from search and list results consistent for repeated indices", () => {
  const repeated = { ...post, onchainData: { hasSameParentAndIndex: true } };
  expect(getChildBountyDisplayIndex(repeated)).toBe("0_0");
  expect(getChildBountyIndex(repeated)).toBe("0_0_42");
  expect(
    getChildBountyIndex({
      parentBountyId: 0,
      index: 0,
      hasSameParentAndIndex: true,
      indexerBlockHeight: 42,
    }),
  ).toBe("0_0_42");
});

it("never builds an undefined height or parent into a polling path", () => {
  const _id = "6a13cc0ae9cd953a2f860266";
  expect(getChildBountyDetailId({ ...post, indexer: null, _id })).toBe(_id);
  expect(getChildBountyDetailId({ parentBountyId: 0, index: 1 })).toBe("0_1");
  expect(getChildBountyDetailId({ index: 1 })).toBeNull();
});
