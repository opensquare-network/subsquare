import { beforeEach, expect, it, vi } from "vitest";
import { backendApi } from "next-common/services/nextApi";
import { EmptyList } from "next-common/utils/constants";
import { matchesRouteParams } from "next-common/utils/routeParams";
import { applicationConfig } from "next-common/utils/fellowship/application/detailConfig";
import { fetchOpenGovTracksProps } from "./tracks";
import { getOffChainPostServerSideProps } from "./offChainPostDetail";

vi.mock("next-common/lib", () => ({
  withCommonProps:
    (handler, { validateParams }) =>
    (context) =>
      matchesRouteParams(validateParams, context.params, context)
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

const objectId = "6b0d81bcdd23fcce61f61826";
const detail = { _id: objectId, applicationUid: "0", status: "new" };
const tracks = {
  summary: { count: 1 },
  fellowshipTracks: [0],
  ambassadorTracks: [],
  tracks: [],
};
function load(id, query = {}) {
  return getOffChainPostServerSideProps(applicationConfig)({
    params: { id },
    query: { id, ...query },
  });
}
beforeEach(() => {
  vi.resetAllMocks();
  fetchOpenGovTracksProps.mockResolvedValue(tracks);
});

it.each(["0", "32", objectId])(
  "resolves Fellowship application %s and paginates comments by post ID",
  async (id) => {
    const comments = { items: [{ content: "First" }], total: 1 };
    backendApi.fetch
      .mockResolvedValueOnce({ result: detail })
      .mockResolvedValueOnce({ result: comments });
    expect(await load(id, { page: "2", page_size: "8" })).toEqual({
      props: { detail, comments, ...tracks },
    });
    expect(backendApi.fetch.mock.calls).toEqual([
      [`fellowship/applications/${id}`],
      [
        `fellowship/applications/${objectId}/comments`,
        { page: "2", pageSize: "8" },
      ],
    ]);
  },
);
it.each(["-1", "3_4", "0x1234", "create", undefined])(
  "rejects %j before requesting application data",
  async (id) => {
    expect(await load(id)).toEqual({ notFound: true });
    expect(fetchOpenGovTracksProps).not.toHaveBeenCalled();
    expect(backendApi.fetch).not.toHaveBeenCalled();
  },
);
it("preserves navigation for missing applications without fetching comments", async () => {
  const pending = Promise.withResolvers();
  backendApi.fetch.mockReturnValueOnce(pending.promise);
  const result = load("999");
  expect(fetchOpenGovTracksProps).toHaveBeenCalledOnce();
  pending.resolve({ error: { status: 404 } });
  expect(await result).toEqual({
    props: { detail: null, comments: EmptyList, ...tracks },
  });
  expect(backendApi.fetch).toHaveBeenCalledOnce();
});
it("keeps applications readable if comments are unavailable", async () => {
  backendApi.fetch
    .mockResolvedValueOnce({ result: detail })
    .mockResolvedValueOnce({ error: { status: 500 } });
  expect((await load("0")).props).toEqual({
    detail,
    comments: EmptyList,
    ...tracks,
  });
  expect(backendApi.fetch).toHaveBeenLastCalledWith(
    `fellowship/applications/${objectId}/comments`,
    { page: "last", pageSize: 200 },
  );
});
