import { beforeEach, expect, it, vi } from "vitest";
import { backendApi } from "next-common/services/nextApi";
import { getServerSideProps as load } from "../../../next/pages/user/[...params]";
import { getServerSideProps as loadCollectives } from "../../../collectives-next/pages/user/[...params]";
import { getServerSideProps as loadKintsugi } from "../../../kintsugi-next/pages/user/[...params]";
import { fetchProfileTreasuryProps } from "./prefile/treasury";
import { fetchOpenGovTracksProps } from "./tracks";
import {
  fetchUserRankHistoryProps,
  fetchUserStatisticsProps,
} from "./fellowship/userStatistics";
import { fetchCollectiveUserProfileProps } from "./fellowship/userProfile";

vi.mock("next-common/components/profile", () => ({ default: null }));
vi.mock("../../../collectives-next/components/profile", () => ({
  default: null,
}));
vi.mock("next-common/utils/constants", () =>
  import("next-common/lib/commonProps/testCookies"),
);
vi.mock("next-common/utils/consts/isAssetHubMigrated", () => ({
  isAssetHubMigrated: () => false,
}));
vi.mock("next-common/services/nextApi", () => ({
  default: { fetch: async () => ({ result: { username: "viewer" } }) },
  backendApi: { fetch: vi.fn() },
}));
vi.mock("next-common/utils/mixedChainUtil", () => ({
  tryConvertToSubstrateAddress: (id) => id,
}));
vi.mock("./tracks", () => ({
  fetchOpenGovTracksProps: vi.fn(async () => ({ summary: {} })),
}));
vi.mock("./prefile/treasury", () => ({ fetchProfileTreasuryProps: vi.fn() }));
vi.mock("./fellowship/userProfile", () => ({
  fetchCollectiveUserProfileProps: vi.fn(),
}));
vi.mock("./fellowship/userStatistics", () => ({
  fetchUserStatisticsProps: vi.fn(),
  fetchUserRankHistoryProps: vi.fn(),
}));

const address = "15roJ4ZrgrZam5BQWJgiGHpgp7ShFQBRNLq6qUfiNqXDZjMK";
const user = { username: "Ousman", bio: "Hello" };
function context(...params) {
  return {
    params: { params },
    query: { params },
    resolvedUrl: `/user/${params.join("/")}`,
    req: { headers: { "user-agent": "test" } },
    res: { setHeader: vi.fn() },
  };
}
beforeEach(() => {
  vi.resetAllMocks();
  fetchOpenGovTracksProps.mockResolvedValue({ summary: {} });
  fetchProfileTreasuryProps.mockResolvedValue({ beneficiariesSummary: null });
  fetchCollectiveUserProfileProps.mockResolvedValue({});
  fetchUserStatisticsProps.mockResolvedValue({});
  fetchUserRankHistoryProps.mockResolvedValue({});
  backendApi.fetch.mockImplementation(async (path) => {
    if (path === "users/Ousman") return { result: user };
    if (path === "users/Ousman/counts")
      return { result: { discussions: 1, comments: 0 } };
    return { result: {} };
  });
});

it.each([
  ["main", load],
  ["Collectives", loadCollectives],
  ["Kintsugi", loadKintsugi],
])(
  "loads username profiles and Posted deep links on %s without address queries",
  async (_, handler) => {
    for (const segments of [
      [],
      ["posted"],
      ["posted", "discussions"],
      ["posted", "comments"],
    ]) {
      const ctx = context("Ousman", ...segments);
      ctx.req.headers.cookie = "auth-token=test-only";
      const { props } = await handler(ctx);
      expect(props?.pageProperties.props).toMatchObject({
        id: "Ousman",
        web2Profile: true,
        user,
        userSummary: { discussions: 1, comments: 0 },
        route: segments.join("/"),
      });
      expect(props.user.username).toBe("viewer");
    }
    expect(fetchProfileTreasuryProps).not.toHaveBeenCalled();
    expect(fetchCollectiveUserProfileProps).not.toHaveBeenCalled();
  },
);

it("keeps a public profile separate from an anonymous viewer", async () => {
  const { props } = await load(context("Ousman"));
  expect(props.user).toBeNull();
  expect(props.pageProperties.props.user).toEqual(user);
});

it("preserves address-based profiles even without a registered user", async () => {
  const result = await load(context(address, "identity"));
  expect(result.props.pageProperties.props).toMatchObject({
    id: address,
    route: "identity",
  });
  expect(fetchProfileTreasuryProps).toHaveBeenCalledWith(address);
  const evm = "0x1234567890abcdef1234567890abcdef12345678";
  expect((await load(context(evm))).props.pageProperties.props.id).toBe(evm);
});

it("validates signup names and malformed nested paths before querying", async () => {
  for (const params of [
    [],
    ["ab"],
    ["2bob"],
    ["a-b"],
    ["abcdefghijklmnopq"],
    ["Ousman", "posted", "a/b"],
  ]) {
    expect(await load(context(...params))).toEqual({ notFound: true });
  }
  expect(backendApi.fetch).not.toHaveBeenCalled();
  expect(await load(context("alice_02"))).toEqual({ notFound: true });
  expect(backendApi.fetch).toHaveBeenCalledWith("users/alice_02");
});

it("retains nested paths when a username resolves to a linked address", async () => {
  backendApi.fetch.mockResolvedValue({ result: { ...user, address } });
  const ctx = context("Ousman", "posted", "comments");
  ctx.resolvedUrl += "?page=2";
  expect(await load(ctx)).toEqual({
    redirect: {
      destination: `/user/${address}/posted/comments?page=2`,
      permanent: false,
    },
  });
});

it("loads counts, tracks and treasury summary concurrently for address profiles", async () => {
  const counts = Promise.withResolvers();
  const tracks = Promise.withResolvers();
  const treasury = Promise.withResolvers();
  backendApi.fetch.mockImplementation(async (path) => {
    if (path === `users/${address}`) return { result: user };
    if (path === `users/${address}/counts`) return counts.promise;
    return { result: {} };
  });
  fetchOpenGovTracksProps.mockReturnValue(tracks.promise);
  fetchProfileTreasuryProps.mockReturnValue(treasury.promise);

  const resultPromise = load(context(address, "deposits"));
  await Promise.resolve();

  expect(backendApi.fetch).toHaveBeenCalledWith(`users/${address}/counts`);
  expect(backendApi.fetch).toHaveBeenCalledWith(`users/${address}`);
  expect(fetchOpenGovTracksProps).toHaveBeenCalled();
  expect(fetchProfileTreasuryProps).toHaveBeenCalledWith(address);

  counts.resolve({ result: { discussions: 1 } });
  tracks.resolve({ summary: { referenda: 3 } });
  treasury.resolve({ beneficiariesSummary: { total: 2 } });
  const result = await resultPromise;

  expect(result.props.pageProperties.props).toMatchObject({
    id: address,
    route: "deposits",
    userSummary: { discussions: 1 },
    user,
    summary: { referenda: 3 },
    beneficiariesSummary: { total: 2 },
  });
});

it("loads collectives profile tracks concurrently with user data", async () => {
  const counts = Promise.withResolvers();
  const tracks = Promise.withResolvers();
  backendApi.fetch.mockImplementation(async (path) => {
    if (path === `users/${address}`) return { result: user };
    if (path === `users/${address}/counts`) return counts.promise;
    return { result: {} };
  });
  fetchOpenGovTracksProps.mockReturnValue(tracks.promise);

  const resultPromise = loadCollectives(context(address, "fellowship"));
  await Promise.resolve();

  expect(backendApi.fetch).toHaveBeenCalledWith(`users/${address}/counts`);
  expect(fetchOpenGovTracksProps).toHaveBeenCalled();

  counts.resolve({ result: { discussions: 2 } });
  tracks.resolve({ summary: { fellowship: 4 } });
  const result = await resultPromise;

  expect(result.props.pageProperties.props).toMatchObject({
    id: address,
    userSummary: { discussions: 2 },
    summary: { fellowship: 4 },
  });
});

it("reports an unavailable profile without turning an outage into a missing user", async () => {
  backendApi.fetch.mockResolvedValue({
    error: { status: 503, message: "unavailable" },
  });
  const ctx = context("Ousman");
  const result = await load(ctx);
  expect(ctx.res.statusCode).toBe(503);
  expect(result.props.pageProperties.props.detailUnavailable).toBe(true);
});
