import { beforeEach, expect, it, vi } from "vitest";
import { backendApi } from "next-common/services/nextApi";
import { EmptyList } from "next-common/utils/constants";
import { fetchOpenGovTracksProps } from "./tracks";
import { getMotionServerSideProps } from "./motion";

vi.mock("next-common/lib", () => ({
  withCommonProps:
    (handler, { validateParams }) =>
    (context) =>
      validateParams.id(context.query.id)
        ? handler(context)
        : { notFound: true },
}));
vi.mock("next-common/services/nextApi", () => ({
  backendApi: { fetch: vi.fn() },
}));
vi.mock("next-common/utils/constants", () => ({
  EmptyList: { items: [], total: 0 },
}));
vi.mock("./tracks", () => ({ fetchOpenGovTracksProps: vi.fn() }));
const objectId = "631b005926905684f9e8b850";
const detail = Object.freeze({
  _id: objectId,
  motionIndex: 0,
  state: "Executed",
});
beforeEach(() => vi.resetAllMocks());

it.each([
  ["council", "motions", "0"],
  ["generalCouncil", "motions", "12_0xaaaa"],
  ["financialCouncil", "financial-motions", objectId],
  ["technicalCommittee", "tech-comm/motions", "0xabc"],
  ["technicalCollective", "tech-comm/motions", "1"],
  ["communityCouncil", "community-council/motions", "0_0x11"],
  ["allianceMotion", "alliance/motions", "42"],
])(
  "loads %s by route ID and its paged comments by post ID",
  async (pallet, path, id) => {
    const comments = { items: [{ content: "abc" }] };
    backendApi.fetch
      .mockResolvedValueOnce({ result: detail })
      .mockResolvedValueOnce({ result: comments });
    fetchOpenGovTracksProps.mockResolvedValue({ tracks: [1] });
    const context = { query: { id, page: "2", page_size: "15" } };
    const { props } = await getMotionServerSideProps(pallet)(context);
    expect(backendApi.fetch.mock.calls).toEqual([
      [`${path}/${id}`],
      [`${path}/${objectId}/comments`, { page: "2", pageSize: "15" }],
    ]);
    expect(props).toEqual({ detail, comments, tracks: [1] });
  },
);

it.each(["summary", "12_abc", "1_2", "0x", "hash/0x12"])(
  "rejects invalid motion route %s before fetching",
  async (id) => {
    expect(
      await getMotionServerSideProps("council")({ query: { id } }),
    ).toEqual({ notFound: true });
    expect(backendApi.fetch).not.toHaveBeenCalled();
  },
);

it("keeps the pending ID and skips comments and extras for an unindexed motion", async () => {
  backendApi.fetch.mockResolvedValue({});
  const { props } = await getMotionServerSideProps("council")({
    query: { id: "0" },
  });
  expect(props).toEqual({ id: "0", detail: null, comments: EmptyList });
  expect(backendApi.fetch).toHaveBeenCalledOnce();
  expect(fetchOpenGovTracksProps).not.toHaveBeenCalled();
});

it("loads summary-only extras alongside comments for Kintsugi", async () => {
  const comments = Promise.withResolvers();
  backendApi.fetch
    .mockResolvedValueOnce({ result: detail })
    .mockReturnValueOnce(comments.promise);
  const extras = vi.fn(async () => ({ summary: { count: 1 } }));
  const result = getMotionServerSideProps(
    "technicalCommittee",
    extras,
  )({ query: { id: "0" } });
  await Promise.resolve();
  expect(extras).toHaveBeenCalledOnce();
  comments.resolve({});
  expect((await result).props).toEqual({
    detail,
    summary: { count: 1 },
    comments: EmptyList,
  });
  expect(fetchOpenGovTracksProps).not.toHaveBeenCalled();
});
