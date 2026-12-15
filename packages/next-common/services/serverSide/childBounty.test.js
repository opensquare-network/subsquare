import { beforeEach, describe, expect, it, vi } from "vitest";
import { backendApi } from "next-common/services/nextApi";
import { EmptyList } from "next-common/utils/constants";
import { fetchOpenGovTracksProps } from "./tracks";
import { getChildBountyServerSideProps } from "./childBounty";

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

const objectId = "6a13cc0ae9cd953a2f860266";
beforeEach(() => {
  vi.resetAllMocks();
  fetchOpenGovTracksProps.mockResolvedValue({ tracks: [1] });
});

describe.each([
  ["childBounties", "treasury/child-bounties"],
  ["multiAssetBounties", "treasury/multi-asset-child-bounties"],
])("%s child bounty SSR", (pallet, path) => {
  const load = getChildBountyServerSideProps(pallet);
  const multi = pallet === "multiAssetBounties";

  it.each(["7", "0_7", "0_7_42", objectId])(
    "loads %s, resolving the parent and comment IDs from the post",
    async (id) => {
      const detail = { _id: objectId, parentBountyId: 0, index: 7 };
      const comments = { items: [{ content: "test" }], total: 1 };
      const parentBounty = { bountyIndex: 0 };
      const responses = {
        [`${path}/${id}`]: detail,
        [`${path}/${objectId}/comments`]: comments,
        "treasury/multi-asset-bounties/0": parentBounty,
      };
      backendApi.fetch.mockImplementation(async (url) => ({
        result: responses[url],
      }));
      const { props } = await load({
        query: { id, page: "2", page_size: "10" },
      });
      expect(backendApi.fetch).toHaveBeenCalledTimes(multi ? 3 : 2);
      expect(backendApi.fetch).toHaveBeenCalledWith(
        `${path}/${objectId}/comments`,
        { page: "2", pageSize: "10" },
      );
      expect(props).toEqual({
        detail,
        comments,
        tracks: [1],
        ...(multi && { parentBounty }),
      });
    },
  );

  it("skips unrelated requests for an unindexed child", async () => {
    backendApi.fetch.mockResolvedValue({});
    const { props } = await load({ query: { id: "0_0" } });
    expect(props).toEqual({ id: "0_0", detail: null, comments: EmptyList });
    expect(backendApi.fetch.mock.calls).toEqual([[`${path}/0_0`]]);
    expect(fetchOpenGovTracksProps).not.toHaveBeenCalled();
  });

  it.each(["summary", "1_2_3_4", "0_", "1_bad"])(
    "rejects %s before fetching",
    async (id) => {
      expect(await load({ query: { id } })).toEqual({ notFound: true });
      expect(backendApi.fetch).not.toHaveBeenCalled();
    },
  );
});

it("does not interpret a child ObjectId as a missing parent ID", async () => {
  const load = getChildBountyServerSideProps("multiAssetBounties");
  const detail = { _id: objectId, index: 4 };
  backendApi.fetch
    .mockResolvedValueOnce({ result: detail })
    .mockResolvedValue({});
  const { props } = await load({ query: { id: objectId } });
  expect(backendApi.fetch).toHaveBeenCalledTimes(2);
  expect(props).toEqual({
    detail,
    parentBounty: null,
    tracks: [1],
    comments: EmptyList,
  });
});
