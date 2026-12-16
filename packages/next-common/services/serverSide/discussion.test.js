import { beforeEach, expect, it, vi } from "vitest";
import { backendApi } from "next-common/services/nextApi";
import { EmptyList } from "next-common/utils/constants";
import { matchesRouteParams } from "next-common/utils/routeParams";
import { fetchOpenGovTracksProps } from "./tracks";
import {
  getDiscussionServerSideProps as load,
  getKintsugiDiscussionServerSideProps as loadKintsugi,
} from "./discussion";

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

const objectId = "631b005926905684f9e8b850";
const detail = { _id: objectId, postUid: 0 };
const poll = { _id: "poll" };
const comments = { items: [{ content: "reply" }], total: 1 };
const extras = {
  summary: { count: 2 },
  tracks: [1],
  fellowshipTracks: [2],
  ambassadorTracks: [3],
};
function context(id, query = {}, cookie = "") {
  return {
    params: { id },
    query: { id, ...query },
    req: { headers: { cookie } },
    res: {},
  };
}

beforeEach(() => {
  vi.resetAllMocks();
  fetchOpenGovTracksProps.mockResolvedValue(extras);
});

it.each(["0", objectId])(
  "loads %s by route ID, then comments by post ID, without poll requests",
  async (id) => {
    backendApi.fetch
      .mockResolvedValueOnce({ result: detail })
      .mockResolvedValueOnce({ result: comments });
    const { props } = await load(context(id, { page: "3", page_size: "15" }));
    expect(backendApi.fetch.mock.calls).toEqual([
      [`posts/${id}`],
      [`posts/${objectId}/comments`, { page: "3", pageSize: "15" }],
    ]);
    expect(props).toEqual({
      detail,
      comments,
      ...extras,
      votes: null,
      myVote: null,
    });
  },
);

it.each(["create", "-1", "3_4", "0x1234", "a/b", undefined])(
  "rejects %j before fetching any page data",
  async (id) => {
    for (const handler of [load, loadKintsugi])
      expect(await handler(context(id))).toEqual({ notFound: true });
    expect(backendApi.fetch).not.toHaveBeenCalled();
    expect(fetchOpenGovTracksProps).not.toHaveBeenCalled();
  },
);

it("loads navigation in parallel with the post and retains it for absent records", async () => {
  const pending = Promise.withResolvers();
  backendApi.fetch.mockReturnValueOnce(pending.promise);
  const result = load(context("999"));
  expect(fetchOpenGovTracksProps).toHaveBeenCalledOnce();
  pending.resolve({ error: { status: 404 } });
  expect((await result).props).toEqual({
    detail: null,
    comments: EmptyList,
    votes: null,
    myVote: null,
    ...extras,
  });
  expect(backendApi.fetch).toHaveBeenCalledOnce();
});

it.each([
  { error: { status: 503, message: "private diagnostics" } },
  { result: { _id: {}, poll } },
  { result: { _id: "  ", poll } },
])(
  "keeps navigation and skips comments and votes for an unavailable discussion %j",
  async (response) => {
    backendApi.fetch.mockResolvedValueOnce(response);
    const { props } = await load(context("0"));
    expect(props).toEqual({
      ...extras,
      detail: null,
      detailUnavailable: true,
      comments: EmptyList,
      votes: null,
      myVote: null,
    });
    expect(backendApi.fetch).toHaveBeenCalledOnce();
  },
);

it.each([null, detail])(
  "keeps the Kintsugi summary and chain without track requests for %j",
  async (post) => {
    backendApi.fetch.mockImplementation(async (url) => ({
      result: { "posts/0": post, "overview/summary": extras.summary }[url],
    }));
    const { props } = await loadKintsugi(context("0"));
    expect(props).toEqual({
      chain: process.env.CHAIN,
      detail: post,
      summary: extras.summary,
      comments: EmptyList,
      votes: null,
      myVote: null,
    });
    expect(fetchOpenGovTracksProps).not.toHaveBeenCalled();
    expect(backendApi.fetch).toHaveBeenCalledTimes(post ? 3 : 2);
  },
);

it("loads public totals without a guest myvote request", async () => {
  const votes = { Yes: 2, No: 1 };
  backendApi.fetch
    .mockResolvedValueOnce({ result: { ...detail, poll } })
    .mockResolvedValueOnce({ result: comments })
    .mockResolvedValueOnce({ result: votes });
  const { props } = await load(context("0"));
  expect(backendApi.fetch.mock.calls).toEqual([
    ["posts/0"],
    [`posts/${objectId}/comments`, { page: "last", pageSize: 200 }],
    ["polls/poll/votes"],
  ]);
  expect(props).toMatchObject({ comments, votes, myVote: null });
});

it("starts comments, public voters and the viewer's vote concurrently", async () => {
  const pending = Promise.withResolvers();
  const votes = { Yes: [{ username: "test" }] };
  const myVote = { option: "Yes" };
  backendApi.fetch
    .mockResolvedValueOnce({ result: { ...detail, poll } })
    .mockReturnValueOnce(pending.promise)
    .mockResolvedValueOnce({ result: votes })
    .mockResolvedValueOnce({ result: myVote });
  const result = load(context("0", {}, "auth-token=test-only"));
  await vi.waitFor(() => expect(backendApi.fetch).toHaveBeenCalledTimes(4));
  expect(backendApi.fetch.mock.calls[2]).toEqual(["polls/poll/votes"]);
  expect(backendApi.fetch.mock.calls[3]).toEqual([
    "polls/poll/myvote",
    {},
    { headers: { Authorization: "Bearer test-only" } },
  ]);
  pending.resolve({ result: comments });
  const { props } = await result;
  expect(props).toMatchObject({ votes, myVote, comments });
  expect(JSON.stringify(props)).not.toContain("test-only");
});

it("keeps failed optional requests serializable", async () => {
  backendApi.fetch
    .mockResolvedValueOnce({ result: { ...detail, poll } })
    .mockResolvedValue({ error: { status: 500 } });
  const { props } = await loadKintsugi(
    context("0", {}, "auth-token=test-only"),
  );
  expect(props).toMatchObject({
    summary: {},
    comments: EmptyList,
    votes: null,
    myVote: null,
  });
  expect(JSON.parse(JSON.stringify(props))).toStrictEqual(props);
});
