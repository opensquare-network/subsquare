import { beforeEach, describe, expect, it, vi } from "vitest";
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

beforeEach(() => {
  vi.resetAllMocks();
  fetchOpenGovTracksProps.mockResolvedValue({ tracks: [1] });
});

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
  slow.resolve({ result: { count: 1 } });
  expect((await result).props.statistics).toEqual({ count: 1 });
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

  it("loads matching child bounties, comments, statistics and tracks", async () => {
    const results = {
      [`${path}/0`]: detail,
      [`${path}/0/${childPath}`]: { items: [{ index: 2 }], total: 1 },
      [`${path}/0/statistics`]: { total: 3 },
      [`${path}/post-id/comments`]: { items: [{ content: "test" }], total: 1 },
      "gov2/tracks": [{ id: 4 }],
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
      statistics: { total: 3 },
      tracksDetail: [{ id: 4 }],
      tracks: [1],
      ...(standard && { appendants: [{ content: "Note" }] }),
    });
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
    expect(
      backendApi.fetch.mock.calls.some(([url]) => url.endsWith("/comments")),
    ).toBe(false);
  });

  it.each(["summary", "0_1"])(
    "rejects non-bounty ID %s before fetching",
    async (id) => {
      expect(await load({ query: { id } })).toEqual({ notFound: true });
      expect(backendApi.fetch).not.toHaveBeenCalled();
    },
  );
});
