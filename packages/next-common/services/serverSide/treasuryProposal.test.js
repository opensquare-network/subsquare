import { beforeEach, describe, expect, it, vi } from "vitest";
import { backendApi } from "next-common/services/nextApi";
import { EmptyList } from "next-common/utils/constants";
import { fetchOpenGovTracksProps } from "./tracks";
import { getTreasuryProposalServerSideProps } from "./treasuryProposal";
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
});

describe.each([
  [treasuryPallets.standard, "treasury/proposals"],
  [treasuryPallets.community, "community-treasury/proposals"],
])("%s proposal SSR", (pallet, path) => {
  const load = getTreasuryProposalServerSideProps(pallet);

  it("loads the proposal by index, comments by post ID and the track props", async () => {
    const detail = { _id: "post-id", proposalIndex: 0 };
    const comments = { items: [{ content: "test" }], total: 1 };
    backendApi.fetch
      .mockResolvedValueOnce({ result: detail })
      .mockResolvedValueOnce({ result: comments });
    fetchOpenGovTracksProps.mockResolvedValue({ tracks: [1] });
    const result = await load({
      query: { id: "0", page: "2", page_size: "10" },
    });
    expect(backendApi.fetch.mock.calls).toEqual([
      [`${path}/0`],
      [`${path}/post-id/comments`, { page: "2", pageSize: "10" }],
    ]);
    expect(result.props).toEqual({ detail, comments, tracks: [1] });
  });

  it("does not fetch comments or tracks for a pending proposal", async () => {
    backendApi.fetch.mockResolvedValueOnce({ result: null });
    const result = await load({ query: { id: "42" } });
    expect(result.props).toEqual({
      id: "42",
      detail: null,
      comments: EmptyList,
    });
    expect(backendApi.fetch).toHaveBeenCalledTimes(1);
    expect(fetchOpenGovTracksProps).not.toHaveBeenCalled();
  });

  it("rejects the summary route before querying the backend", async () => {
    expect(await load({ query: { id: "summary" } })).toEqual({
      notFound: true,
    });
    expect(backendApi.fetch).not.toHaveBeenCalled();
  });
});

it("keeps Kintsugi's summary-only loader and empty comments fallback", async () => {
  const detail = { _id: "post-id" };
  backendApi.fetch
    .mockResolvedValueOnce({ result: detail })
    .mockResolvedValueOnce({});
  const load = getTreasuryProposalServerSideProps(
    treasuryPallets.standard,
    async () => ({
      summary: { count: 2 },
    }),
  );
  const result = await load({ query: { id: "2" } });
  expect(result.props).toEqual({
    detail,
    comments: EmptyList,
    summary: { count: 2 },
  });
  expect(fetchOpenGovTracksProps).not.toHaveBeenCalled();
});
