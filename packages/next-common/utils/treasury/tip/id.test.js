import { expect, it } from "vitest";
import { getTipDetailId, getTipHash } from "./id";
import normalizeTipListItem from "next-common/utils/viewfuncs/treasury/normalizeTipListItem";

const hash = `0x${"ab".repeat(32)}`;
const _id = "6abda716122a21953955714f";

it("keeps height zero and scopes reused tip hashes to the creation block", () => {
  expect(getTipDetailId({ _id, height: 0, hash })).toBe(`0_${hash}`);
  expect(
    getTipDetailId({
      _id,
      onchainData: { hash, indexer: { blockHeight: 123 } },
    }),
  ).toBe(`123_${hash}`);
});

it("falls back to a post ID, then a hash, without generating partial URLs", () => {
  expect(getTipDetailId({ _id, hash })).toBe(_id);
  expect(getTipDetailId({ hash })).toBe(hash);
  expect(getTipDetailId({ height: 0 })).toBeNull();
  expect(getTipDetailId(null)).toBeNull();
});

it("only queries chain storage with a tip hash", () => {
  expect(getTipHash(`123_${hash}`)).toBe(hash);
  expect(getTipHash(hash)).toBe(hash);
  expect(getTipHash(_id)).toBeNull();
  expect(getTipHash(`invalid_${hash}`)).toBeNull();
});

it("preserves the tip creation height and a zero vote count on the list", () => {
  const row = normalizeTipListItem("kusama", {
    hash,
    height: 0,
    title: ["legacy"],
    state: { state: "NewTip", tipsCount: 0 },
    onchainData: { medianValue: 0 },
  });
  expect(row).toMatchObject({
    detailLink: `/treasury/tips/0_${hash}`,
    title: "--",
    status: "Tipping (0)",
    value: 0,
  });
});

it("does not show a median award for a retracted tip", () => {
  const row = normalizeTipListItem("acala", {
    hash,
    state: { name: "TipRetracted" },
    onchainData: { medianValue: 10 },
  });
  expect(row).toMatchObject({
    detailLink: `/treasury/tips/${hash}`,
    status: "Retracted",
    value: null,
  });
});
