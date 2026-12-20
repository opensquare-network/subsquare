import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { backendApi } from "next-common/services/nextApi";
import { EmptyList } from "next-common/utils/constants";
import { fetchOpenGovTracksProps } from "./tracks";
import { getBountyServerSideProps } from "./bounty";

vi.mock("next-common/lib", () => ({
  withCommonProps:
    (load, { validateParams }) =>
    (context) =>
      validateParams.id(context.query.id) ? load(context) : { notFound: true },
}));
vi.mock("next-common/services/nextApi", () => ({
  backendApi: { fetch: vi.fn() },
}));
vi.mock("next-common/utils/constants", () => ({
  EmptyList: { items: [], total: 0 },
}));
vi.mock("./tracks", () => ({ fetchOpenGovTracksProps: vi.fn() }));

const statistics = {
  categories: {
    others: {
      totalPayoutFiatValue: "3.10",
      childBounties: [{ index: 0, blockHeight: 42, payoutFiatValue: "3.10" }],
    },
  },
  curators: {},
  beneficiaries: {},
};
const compact = {
  categories: { others: { totalPayoutFiatValue: "3.10", payoutIds: [0] } },
  curators: {},
  beneficiaries: {},
  payouts: [[0, 42, "3.10"]],
};

beforeEach(() => {
  vi.resetAllMocks();
  fetchOpenGovTracksProps.mockResolvedValue({ tracks: [1] });
});

afterEach(() => vi.useRealTimers());

it("does not block comments or navigation on slow bounty statistics", async () => {
  const slow = Promise.withResolvers();
  backendApi.fetch.mockImplementation(async (url) => {
    if (url.endsWith("/statistics")) return slow.promise;
    if (url === "treasury/bounties/0") return { result: { _id: "post" } };
    return {};
  });
  const result = getBountyServerSideProps("bounties")({ query: { id: "0" } });
  await vi.waitFor(() =>
    expect(fetchOpenGovTracksProps).toHaveBeenCalledOnce(),
  );
  expect(backendApi.fetch).toHaveBeenCalledWith(
    "treasury/bounties/post/comments",
    { page: "last", pageSize: 200 },
  );
  slow.resolve({ result: statistics });
  expect((await result).props.statistics).toEqual(compact);
});

describe.each([
  ["bounties", "treasury/bounties", "child-bounties"],
  [
    "multiAssetBounties",
    "treasury/multi-asset-bounties",
    "multi-asset-child-bounties",
  ],
])("%s SSR", (pallet, path, childPath) => {
  const load = getBountyServerSideProps(pallet);
  const detail = { _id: "post-id", bountyIndex: 0 };
  const standard = pallet === "bounties";

  it.each([404, 503])(
    "returns HTTP %i fallbacks before stalled route reads finish",
    async (status) => {
      vi.useFakeTimers();
      const response = Promise.withResolvers();
      const stalled = Promise.withResolvers();
      backendApi.fetch
        .mockReturnValueOnce(response.promise)
        .mockReturnValue(stalled.promise);
      const done = vi.fn();
      const result = load({ query: { id: "0" } }).then(done);
      await vi.advanceTimersByTimeAsync(20);
      const reads = backendApi.fetch.mock.calls.slice(1);
      expect(reads.map(([url]) => url)).toEqual([
        `${path}/0/${childPath}`,
        "gov2/tracks",
        `${path}/0/statistics`,
        ...(standard ? [`${path}/0/appendants`] : []),
      ]);
      expect(reads[0][1]).toEqual({ pageSize: 5 });
      response.resolve({ error: { status } });
      await vi.advanceTimersByTimeAsync(0);
      expect(done).toHaveBeenCalledWith({
        props: {
          id: "0",
          comments: EmptyList,
          childBounties: EmptyList,
          detail: null,
          ...(status === 503 && { detailUnavailable: true }),
        },
      });
      for (const [, , options] of reads)
        expect(options.signal.aborted).toBe(true);
      stalled.reject(new Error("late statistics failure"));
      await result;
    },
  );

  it("loads matching child bounties, comments, statistics and tracks", async () => {
    const results = {
      [`${path}/0`]: detail,
      [`${path}/0/${childPath}`]: { items: [{ index: 2 }], total: 1 },
      [`${path}/0/statistics`]: statistics,
      [`${path}/post-id/comments`]: { items: [{ content: "test" }], total: 1 },
      "gov2/tracks": [
        {
          id: 4,
          name: "treasury",
          _id: "mongo-id",
          originalName: "treasury\u0000",
          minApproval: { reciprocal: { factor: 1 } },
          minSupport: { linearDecreasing: { length: 1 } },
        },
      ],
      "treasury/bounties/0/appendants": [{ content: "Note" }],
    };
    backendApi.fetch.mockImplementation(async (url) => ({
      result: results[url],
    }));
    const { props } = await load({
      query: { id: "0", page: "2", page_size: "10" },
    });
    expect(backendApi.fetch).toHaveBeenCalledWith(`${path}/0/${childPath}`, {
      pageSize: 5,
    });
    expect(backendApi.fetch).toHaveBeenCalledWith(`${path}/post-id/comments`, {
      page: "2",
      pageSize: "10",
    });
    expect(backendApi.fetch).toHaveBeenCalledTimes(standard ? 6 : 5);
    expect(props).toEqual({
      detail,
      childBounties: results[`${path}/0/${childPath}`],
      comments: results[`${path}/post-id/comments`],
      statistics: compact,
      tracksDetail: [{ id: 4, name: "treasury" }],
      tracks: [1],
      ...(standard && { appendants: [{ content: "Note" }] }),
    });
  });

  it("keeps preview values and repeated child links without serializing full child posts", async () => {
    const preview = {
      _id: "id",
      index: 0,
      parentBountyId: 0,
      title: "Preview",
      indexer: { blockHeight: 0 },
      onchainData: {
        value: "0",
        state: { state: "Claimed" },
        hasSameParentAndIndex: true,
        ...(!standard && { assetKind: { v5: { interior: "here" } } }),
      },
    };
    const full = {
      ...preview,
      rootPost: { content: "full article" },
      indexer: { blockHeight: 0, blockHash: "hash" },
      onchainData: { ...preview.onchainData, timeline: [1, 2, 3] },
    };
    backendApi.fetch.mockImplementation(async (url) => ({
      result: {
        [`${path}/0`]: detail,
        [`${path}/0/${childPath}`]: {
          items: [full],
          total: 10,
          page: 1,
          pageSize: 5,
        },
        [`${path}/0/statistics`]: {
          categories: { curator: null },
          curators: {},
          beneficiaries: {},
        },
      }[url],
    }));
    const { props } = await load({ query: { id: "0" } });
    expect(props.childBounties).toStrictEqual({
      items: [preview],
      total: 10,
      page: 1,
      pageSize: 5,
    });
    expect(props.statistics).toBeNull();
    expect(full.onchainData.timeline).toEqual([1, 2, 3]);
  });

  it("returns serializable fallbacks for missing optional data", async () => {
    backendApi.fetch
      .mockResolvedValue({})
      .mockResolvedValueOnce({ result: detail });
    const { props } = await load({ query: { id: "0" } });
    expect(props).toEqual({
      detail,
      comments: EmptyList,
      childBounties: EmptyList,
      statistics: null,
      tracksDetail: null,
      tracks: [1],
      ...(standard && { appendants: [] }),
    });
  });

  it("keeps the route ID while waiting for the backend to index the bounty", async () => {
    backendApi.fetch.mockResolvedValue({});
    const { props } = await load({ query: { id: "42" } });
    expect(props).toEqual({
      id: "42",
      detail: null,
      comments: EmptyList,
      childBounties: EmptyList,
    });
    expect(fetchOpenGovTracksProps).not.toHaveBeenCalled();
    expect(backendApi.fetch.mock.calls).toEqual([[`${path}/42`]]);
  });

  it.each(["summary", "0_1"])(
    "rejects non-bounty ID %s before fetching",
    async (id) => {
      expect(await load({ query: { id } })).toEqual({ notFound: true });
      expect(backendApi.fetch).not.toHaveBeenCalled();
    },
  );
});
