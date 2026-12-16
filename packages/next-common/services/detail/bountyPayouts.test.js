import { beforeEach, expect, it, vi } from "vitest";
import { backendApi } from "next-common/services/nextApi";
import { fetchBountyPayouts } from "./bountyPayouts";

vi.mock("next-common/services/nextApi", () => ({
  backendApi: { fetch: vi.fn() },
}));
beforeEach(() => vi.resetAllMocks());

it.each(["child-bounties", "multi-asset-child-bounties"])(
  "matches %s by parent, index and height in payout order",
  async (childPath) => {
    const signal = new AbortController().signal;
    const rows = [
      { index: 0, blockHeight: 20, payoutFiatValue: "1.10" },
      { index: 0, blockHeight: 10, payoutFiatValue: "2.20" },
      { index: 0, blockHeight: 10, payoutFiatValue: "0.05" },
      { index: 2, blockHeight: 5, payoutFiatValue: "0.00" },
      { index: 3, blockHeight: 0, payoutFiatValue: "1.00" },
    ];
    const repeated = {
      parentBountyId: 0,
      index: 0,
      onchainData: { hasSameParentAndIndex: true },
    };
    backendApi.fetch.mockResolvedValue({
      result: [
        { ...repeated, indexer: { blockHeight: 10 }, title: "old" },
        { ...repeated, indexer: { blockHeight: 20 }, title: "new" },
        {
          parentBountyId: 0,
          index: 2,
          indexer: { blockHeight: 5 },
          title: "single",
        },
      ],
    });
    const items = await fetchBountyPayouts(childPath, 0, rows, signal);
    const path = `treasury/${childPath}`;
    expect(backendApi.fetch).toHaveBeenCalledWith(
      `${path}?simple=true&ids=0_0_20&ids=0_0_10&ids=0_2_5&ids=0_3_0`,
      {},
      { signal },
    );
    expect(items).toEqual([
      { ...rows[0], title: "new", detailLink: `/${path}/0_0_20` },
      { ...rows[1], title: "old", detailLink: `/${path}/0_0_10` },
      { ...rows[2], title: "old", detailLink: `/${path}/0_0_10` },
      { ...rows[3], title: "single", detailLink: `/${path}/0_2` },
      { ...rows[4], title: "--", detailLink: `/${path}/0_3_0` },
    ]);
  },
);

it("distinguishes empty pages from failed lookups", async () => {
  expect(await fetchBountyPayouts("child-bounties", 0, [])).toEqual([]);
  expect(backendApi.fetch).not.toHaveBeenCalled();
  backendApi.fetch.mockResolvedValue({ error: { status: 503 } });
  expect(
    await fetchBountyPayouts("child-bounties", 0, [
      { index: 0, blockHeight: 0 },
    ]),
  ).toBeNull();
});
