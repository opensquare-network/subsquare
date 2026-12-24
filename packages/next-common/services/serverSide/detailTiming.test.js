import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { backendApi } from "next-common/services/nextApi";
import { getBountyServerSideProps } from "./bounty";
import { getChildBountyServerSideProps } from "./childBounty";
import { getTreasurySpendServerSideProps } from "./treasurySpend";
import { getDemocracyReferendumServerSideProps } from "./democracyReferendum";
import {
  getOpenGovReferendumServerSideProps as openGov,
  getFellowshipReferendumServerSideProps as fellowship,
  getAmbassadorReferendumServerSideProps as ambassador,
} from "./referenda/detail";

vi.mock("next-common/services/nextApi", () => {
  const api = { fetch: vi.fn() };
  return { default: api, backendApi: api };
});
vi.mock("next-common/utils/constants", () => ({
  CACHE_KEY: {},
  EmptyList: { items: [], total: 0 },
}));
vi.mock("next-common/utils/consts/settings", () => ({
  default: () => ({ modules: { referenda: true }, assethubMigration: true }),
}));

function request({ id = "0", navigation = false } = {}) {
  return {
    params: { id },
    query: { id },
    resolvedUrl: `/referenda/${id}`,
    req: { headers: navigation ? { "x-nextjs-data": "1" } : {} },
    res: { statusCode: 200, setHeader: vi.fn() },
  };
}

const paths = () => backendApi.fetch.mock.calls.map(([path]) => path);
const nav = ["overview/summary", "gov2/tracks/summary"];
const extra = [
  "gov2/referendums/0/vote-stats",
  "gov2/tracks",
  "gov2/referenda/0/appendants",
  ...nav,
];
const common = ["admins", "inspect/scan-height", "inspect/relay-scan-height"];
const post = { _id: "post-id" };

beforeEach(() => {
  vi.useFakeTimers();
  backendApi.fetch.mockResolvedValue({});
});
afterEach(() => {
  vi.useRealTimers();
  vi.resetAllMocks();
});

it.each([
  ["/referenda/0", openGov],
  ["/fellowship/referenda/0", fellowship],
  ["/ambassador/referenda/0", ambassador],
  ["/treasury/bounties/0", getBountyServerSideProps("bounties")],
])(
  "keeps the ID without classifying %s as a list or detail route",
  async (resolvedUrl, load) => {
    backendApi.fetch.mockResolvedValueOnce({ result: post });
    const { props } = await load({ ...request(), resolvedUrl });
    for (const route of [props, props.pageProperties]) {
      expect(route.id).toBe("0");
      expect(route).not.toHaveProperty("isList");
      expect(route).not.toHaveProperty("listPageType");
      expect(route).not.toHaveProperty("type");
      expect(route).not.toHaveProperty("isDetail");
    }
    expect(props.pageProperties.referenceTime).toBe(Date.now());
    expect(props.pageProperties.props).toMatchObject({ id: "0", detail: post });
  },
);

it("starts route reads with the detail on navigation and starts comments without waiting for statistics", async () => {
  const detail = Promise.withResolvers();
  const votes = Promise.withResolvers();
  backendApi.fetch
    .mockReturnValueOnce(detail.promise)
    .mockReturnValueOnce(votes.promise);
  const result = openGov(request({ navigation: true }));
  expect(paths()).toEqual(["gov2/referendums/0", ...extra, ...common]);
  detail.resolve({ result: post });
  await vi.advanceTimersByTimeAsync(0);
  expect(paths().at(-1)).toBe("gov2/referendums/post-id/comments");
  votes.resolve({ result: { votes: 5 } });
  const { props } = await result;
  expect(props.pageProperties.props.voteStats).toEqual({ votes: 5 });
  expect(paths()).toHaveLength(10);
});

it("overlaps a slow HTML detail with route reads and never starts them twice", async () => {
  const detail = Promise.withResolvers();
  backendApi.fetch.mockReturnValueOnce(detail.promise);
  const result = openGov(request());
  await vi.advanceTimersByTimeAsync(19);
  expect(paths()).toEqual(["gov2/referendums/0", ...common]);
  await vi.advanceTimersByTimeAsync(1);
  expect(paths()).toEqual(["gov2/referendums/0", ...common, ...extra]);
  detail.resolve({ result: post });
  await result;
  expect(paths()).toHaveLength(10);
  expect(vi.getTimerCount()).toBe(0);
});

it("does not delay fast HTML responses or start work after a fast miss", async () => {
  backendApi.fetch.mockResolvedValueOnce({ result: post });
  await openGov(request());
  expect(paths()).toHaveLength(10);
  backendApi.fetch.mockClear();
  await openGov(request());
  await vi.advanceTimersByTimeAsync(100);
  expect(paths()).toEqual(["gov2/referendums/0", ...common]);
});

it.each([404, 503])(
  "aborts outstanding navigation reads on HTTP %i without waiting or requesting comments",
  async (status) => {
    backendApi.fetch.mockImplementation((path) =>
      extra.includes(path) ? new Promise(() => {}) : Promise.resolve({}),
    );
    backendApi.fetch.mockResolvedValueOnce({ error: { status } });
    const ctx = request({ navigation: true });
    const { props } = await openGov(ctx);
    expect(props.pageProperties.props).toEqual({
      id: "0",
      detail: null,
      comments: { items: [], total: 0 },
      voteStats: {},
      ...(status === 503 && { detailUnavailable: true }),
    });
    expect(ctx.res.statusCode).toBe(200);
    expect(paths()).toHaveLength(9);
    for (const [path, , options] of backendApi.fetch.mock.calls) {
      if (extra.includes(path)) expect(options.signal.aborted).toBe(true);
    }
  },
);

it("never preloads a rejected route", async () => {
  expect(await openGov(request({ navigation: true, id: "summary" }))).toEqual({
    notFound: true,
  });
  expect(paths()).toEqual([]);
});

it.each([
  [
    "fellowship/referenda",
    fellowship,
    ["fellowship/params", ...nav],
    "fellowship/members/alice/evidences/proof",
  ],
  ["ambassador/referenda", ambassador, ["ambassador/params", ...nav]],
  [
    "treasury/bounties",
    getBountyServerSideProps("bounties"),
    ["treasury/bounties/0/statistics", ...nav],
  ],
  ["treasury/spends", getTreasurySpendServerSideProps("treasury"), nav],
  [
    "treasury/multi-asset-child-bounties",
    getChildBountyServerSideProps("multiAssetBounties"),
    nav,
    "treasury/multi-asset-bounties/0",
  ],
  ["democracy/referendums", getDemocracyReferendumServerSideProps, nav],
])(
  "%s waits for the post only for dependent reads",
  async (path, load, early, linked) => {
    const detail = Promise.withResolvers();
    backendApi.fetch.mockReturnValueOnce(detail.promise);
    const result = load(request({ navigation: true }));
    expect(paths()).toEqual(expect.arrayContaining(early));
    if (linked) expect(paths()).not.toContain(linked);
    expect(paths().some((url) => url.endsWith("/comments"))).toBe(false);
    detail.resolve({
      result: {
        ...post,
        parentBountyId: 0,
        onchainData: {
          memberships: [{ who: "alice", evidence: { cid: "proof" } }],
        },
      },
    });
    await result;
    expect(paths()).toContain(`${path}/post-id/comments`);
    if (linked) expect(paths()).toContain(linked);
    for (const url of early)
      expect(paths().filter((p) => p === url)).toHaveLength(1);
  },
);
