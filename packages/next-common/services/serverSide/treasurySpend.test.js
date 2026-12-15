import { beforeEach, describe, expect, it, vi } from "vitest";
import { backendApi } from "next-common/services/nextApi";
import { EmptyList } from "next-common/utils/constants";
import { fetchOpenGovTracksProps } from "./tracks";
import { getTreasurySpendServerSideProps } from "./treasurySpend";
import treasuryPallets from "next-common/utils/treasury/pallets";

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
  fetchOpenGovTracksProps.mockResolvedValue({
    tracks: [1],
    fellowshipTracks: [2],
  });
});

describe.each([
  [treasuryPallets.standard, "treasury/spends"],
  [treasuryPallets.fellowship, "fellowship/treasury/spends"],
])("%s spend SSR", (pallet, path) => {
  const load = getTreasurySpendServerSideProps(pallet);
  const detail = { _id: "post-id", index: 0 };

  it("loads the spend by index, comments by post ID and both track lists", async () => {
    const comments = { items: [{ content: "Comment" }], total: 1 };
    backendApi.fetch
      .mockResolvedValueOnce({ result: detail })
      .mockResolvedValueOnce({ result: comments });
    const { props } = await load({
      query: { id: "0", page: "2", page_size: "10" },
    });
    expect(backendApi.fetch.mock.calls).toEqual([
      [`${path}/0`],
      [`${path}/post-id/comments`, { page: "2", pageSize: "10" }],
    ]);
    expect(props).toEqual({
      detail,
      comments,
      tracks: [1],
      fellowshipTracks: [2],
    });
  });

  it("uses the default comments page and empty list fallback", async () => {
    backendApi.fetch
      .mockResolvedValueOnce({ result: detail })
      .mockResolvedValueOnce({});
    const { props } = await load({ query: { id: "0" } });
    expect(backendApi.fetch).toHaveBeenCalledWith(`${path}/post-id/comments`, {
      page: "last",
      pageSize: 200,
    });
    expect(props.comments).toBe(EmptyList);
  });

  it("keeps the ID on pending spends and skips comments and tracks", async () => {
    backendApi.fetch.mockResolvedValue({});
    const { props } = await load({ query: { id: "9" } });
    expect(props).toEqual({ id: "9", detail: null, comments: EmptyList });
    expect(backendApi.fetch.mock.calls).toEqual([[`${path}/9`]]);
    expect(fetchOpenGovTracksProps).not.toHaveBeenCalled();
  });

  it.each(["summary", "0_1"])(
    "rejects %s before calling the backend",
    async (id) => {
      expect(await load({ query: { id } })).toEqual({ notFound: true });
      expect(backendApi.fetch).not.toHaveBeenCalled();
    },
  );
});
