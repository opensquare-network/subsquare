import { beforeEach, expect, it, vi } from "vitest";
import { backendApi } from "next-common/services/nextApi";
import { EmptyList } from "next-common/utils/constants";
import { fetchOpenGovTracksProps } from "../tracks";
import {
  getOpenGovReferendumServerSideProps as openGov,
  getFellowshipReferendumServerSideProps as fellowship,
  getAmbassadorReferendumServerSideProps as ambassador,
} from "./detail";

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
vi.mock("../tracks", () => ({ fetchOpenGovTracksProps: vi.fn() }));

const navigation = { tracks: [1], summary: { count: 4 } };
const context = { query: { id: "0", page: "2", page_size: "7" } };
const page = { page: "2", pageSize: "7" };
const detail = { _id: "post-id", referendumIndex: 0 };
const comments = { items: [{ content: "Hi" }] };
beforeEach(() => {
  vi.resetAllMocks();
  fetchOpenGovTracksProps.mockResolvedValue(navigation);
});

for (const [api, load] of [
  ["gov2/referendums", openGov],
  ["fellowship/referenda", fellowship],
  ["ambassador/referenda", ambassador],
]) {
  it(`${api} rejects invalid routes before loading navigation`, async () => {
    expect(await load({ query: { id: "summary" } })).toEqual({
      notFound: true,
    });
    expect(backendApi.fetch).not.toHaveBeenCalled();
    expect(fetchOpenGovTracksProps).not.toHaveBeenCalled();
  });

  it.each([404, 408, 429, 500])(
    `${api} handles HTTP %i without dependent requests`,
    async (status) => {
      backendApi.fetch.mockResolvedValue({
        error: { status, message: "private diagnostics" },
      });
      const { props } = await load(context);
      expect(props).toEqual({
        id: "0",
        detail: null,
        comments: EmptyList,
        ...(load === openGov && { voteStats: {} }),
        ...(load === ambassador && navigation),
        ...(status !== 404 && { detailUnavailable: true }),
      });
      expect(backendApi.fetch.mock.calls).toEqual([[`${api}/0`]]);
      expect(fetchOpenGovTracksProps).toHaveBeenCalledTimes(
        load === ambassador ? 1 : 0,
      );
    },
  );
}

it("starts OpenGov statistics, tracks, appendants and navigation while comments are outstanding", async () => {
  const pending = Promise.withResolvers();
  backendApi.fetch
    .mockResolvedValueOnce({ result: detail })
    .mockReturnValueOnce(pending.promise)
    .mockResolvedValueOnce({ result: { votes: 5 } })
    .mockResolvedValueOnce({
      result: [
        {
          _id: "mongo-id",
          id: 4,
          name: "treasury",
          originalName: "treasury\u0000",
          description: "Treasury track",
          minApproval: { reciprocal: { factor: 1 } },
          minSupport: { linearDecreasing: { length: 1 } },
          minEnactmentPeriod: 10,
        },
      ],
    })
    .mockResolvedValueOnce({ result: ["note"] });
  const result = openGov(context);
  await vi.waitFor(() =>
    expect(fetchOpenGovTracksProps).toHaveBeenCalledOnce(),
  );
  expect(backendApi.fetch.mock.calls).toEqual([
    ["gov2/referendums/0"],
    ["gov2/referendums/post-id/comments", page],
    ["gov2/referendums/0/vote-stats"],
    ["gov2/tracks"],
    ["gov2/referenda/0/appendants"],
  ]);
  pending.resolve({ result: comments });
  expect((await result).props).toEqual({
    detail,
    comments,
    ...navigation,
    voteStats: { votes: 5 },
    tracksDetail: [
      {
        id: 4,
        name: "treasury",
        description: "Treasury track",
        minEnactmentPeriod: 10,
      },
    ],
    appendants: ["note"],
  });
});

it("loads Ambassador navigation before the post resolves and params with comments", async () => {
  const navigationRequest = Promise.withResolvers();
  fetchOpenGovTracksProps.mockReturnValue(navigationRequest.promise);
  backendApi.fetch
    .mockResolvedValueOnce({ result: detail })
    .mockResolvedValueOnce({ result: comments })
    .mockResolvedValueOnce({ result: { period: 3 } });
  const result = ambassador(context);
  expect(fetchOpenGovTracksProps).toHaveBeenCalledOnce();
  await vi.waitFor(() =>
    expect(backendApi.fetch).toHaveBeenCalledWith("ambassador/params"),
  );
  expect(backendApi.fetch).toHaveBeenCalledWith(
    "ambassador/referenda/post-id/comments",
    page,
  );
  navigationRequest.resolve(navigation);
  expect((await result).props).toEqual({
    detail,
    comments,
    ...navigation,
    ambassadorParams: { period: 3 },
  });
});

it("keeps Fellowship evidence comments separate and paginates both lists", async () => {
  const post = {
    ...detail,
    onchainData: { memberships: [{ who: "alice", evidence: { cid: "cid" } }] },
  };
  const path = "fellowship/members/alice/evidences/cid";
  const evidenceComments = { items: [{ content: "proof" }] };
  const records = {
    "fellowship/referenda/0": post,
    "fellowship/referenda/post-id/comments": comments,
    "fellowship/params": { period: 3 },
    [path]: { cid: "cid" },
    [`${path}/comments`]: evidenceComments,
  };
  backendApi.fetch.mockImplementation(async (url) => ({
    result: records[url],
  }));
  expect((await fellowship(context)).props).toEqual({
    detail: post,
    comments,
    evidence: { cid: "cid" },
    evidenceComments,
    fellowshipParams: { period: 3 },
    ...navigation,
  });
  expect(backendApi.fetch).not.toHaveBeenCalledWith("fellowship/tracks");
  expect(backendApi.fetch).toHaveBeenCalledWith(`${path}/comments`, page);
  expect(backendApi.fetch).toHaveBeenCalledWith(
    "fellowship/referenda/post-id/comments",
    page,
  );
});

it.each([
  { who: "alice", evidence: {} },
  { evidence: { cid: "cid" } },
  { who: "alice", evidence: { cid: "cid" } },
])(
  "keeps failed evidence and incomplete membership serializable for %j",
  async (membership) => {
    const post = { ...detail, onchainData: { memberships: [membership] } };
    backendApi.fetch
      .mockResolvedValueOnce({ result: post })
      .mockResolvedValue({ error: { status: 500 } });
    const { props } = await fellowship(context);
    expect(props).toEqual({
      detail: post,
      comments: EmptyList,
      evidence: null,
      evidenceComments: EmptyList,
      fellowshipParams: {},
      ...navigation,
    });
    expect(JSON.parse(JSON.stringify(props))).toStrictEqual(props);
    expect(backendApi.fetch).toHaveBeenCalledTimes(
      membership.who && membership.evidence.cid ? 5 : 3,
    );
  },
);
