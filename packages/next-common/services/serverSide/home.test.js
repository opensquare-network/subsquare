import { beforeEach, expect, it, vi } from "vitest";
import { backendApi } from "next-common/services/nextApi";
import getChainSettings from "next-common/utils/consts/settings";
import {
  isAssetHubChain,
  isCollectivesChain,
  isShibuyaChain,
} from "next-common/utils/chain";
import { fetchHomePageProps, fetchKintsugiHomePageProps } from "./home";

vi.mock("next-common/services/nextApi", () => ({
  backendApi: { fetch: vi.fn() },
}));
vi.mock("next-common/utils/consts/settings", () => ({ default: vi.fn() }));
let chain;
vi.mock("next-common/utils/constants", () => ({
  get CHAIN() {
    return chain;
  },
}));
vi.mock("next-common/utils/chain", () => ({
  isAssetHubChain: vi.fn(),
  isCollectivesChain: vi.fn(),
  isShibuyaChain: vi.fn(),
}));
vi.mock("next-common/utils/consts/menu/treasury", () => ({
  getTreasuryMenu: (summary) => ({ items: summary.treasury || [] }),
}));
vi.mock("next-common/utils/consts/menu/democracy", () => ({
  getDemocracyMenu: (summary) => ({ items: summary.democracy || [] }),
}));
vi.mock("next-common/utils/consts/menu/alliance", () => ({
  Names: { alliance: "ALLIANCE" },
  getAllianceMenu: (summary) => ({ items: summary.alliance || [] }),
}));
vi.mock("next-common/utils/consts/menu/council", () => ({
  Names: { council: "COUNCIL" },
}));
vi.mock("next-common/utils/consts/menu/tc", () => ({
  Names: { techComm: "Technical Committee" },
}));
vi.mock("next-common/utils/consts/menu/financialCouncil", () => ({
  Names: { financialCouncil: "FINANCIAL COUNCIL" },
}));
vi.mock("next-common/utils/consts/menu/communityCouncil", () => ({
  Names: { communityCouncil: "COMMUNITY COUNCIL" },
}));
vi.mock("next-common/utils/consts/menu/communityTreasury", () => ({
  Names: { communityTreasury: "COMMUNITY TREASURY" },
}));

function paths() {
  return backendApi.fetch.mock.calls.map(([path]) => path).sort();
}

beforeEach(() => {
  vi.resetAllMocks();
  chain = "kusama";
  backendApi.fetch.mockImplementation(async (path) => ({ result: path }));
});

it("starts independent lists, tracks and forum calls together and only gates active tabs on recent counts", async () => {
  getChainSettings.mockReturnValue({
    modules: {
      discussions: true,
      referenda: true,
      treasury: true,
      democracy: true,
      council: { archived: true },
      technicalCommittee: { archived: true },
    },
    integrations: { discourseForum: true, polkassembly: { discussions: true } },
  });
  const summary = Promise.withResolvers();
  const pending = Promise.withResolvers();
  backendApi.fetch.mockImplementation(async (path) => {
    if (path === "overview/recent/summary") return summary.promise;
    await pending.promise;
    if (path === "forum/posts") {
      return {
        result: [{ topic_id: 42, category_id: 3, cooked: "<p>Post</p>" }],
      };
    }
    if (path === "forum/categories") {
      return { result: [{ id: 3, name: "Governance", topics: [] }] };
    }
    return { result: [path] };
  });
  const page = fetchHomePageProps();
  const independent = [
    "overview/recent/summary",
    "overview/summary",
    "gov2/tracks/summary",
    "overview/discussions",
    "overview/referenda",
    "overview/motions",
    "overview/tc-motions",
    "forum/posts",
    "forum/categories",
  ];
  expect(paths()).toEqual(independent.sort());

  const recentSummary = {
    treasury: [
      { value: "spends", activeCount: 0 },
      { value: "bounties", activeCount: 2 },
      { value: "tips", activeCount: 3 },
    ],
    democracy: [{ value: "democracyProposals", activeCount: 1 }],
  };
  summary.resolve({ result: recentSummary });
  await vi.waitFor(() =>
    expect(paths()).toEqual(
      [...independent, "overview/bounties", "overview/public-proposals"].sort(),
    ),
  );
  expect(backendApi.fetch).toHaveBeenCalledWith("overview/bounties", {
    pageSize: 10,
    simple: true,
  });
  pending.resolve();
  const { props } = await page;
  expect(props).toEqual({
    summary: ["overview/summary"],
    overviewSummary: ["overview/summary"],
    recentSummary,
    tracks: ["gov2/tracks/summary"],
    fellowshipTracks: [],
    ambassadorTracks: [],
    forumLatestTopics: { items: [{ topic_id: 42, category_id: 3 }] },
    forumCategories: { items: [{ id: 3, name: "Governance" }] },
    recentProposals: {
      discussions: { subsquare: ["overview/discussions"] },
      referenda: ["overview/referenda"],
      democracy: { democracyProposals: ["overview/public-proposals"] },
      treasury: { bounties: ["overview/bounties"] },
      COUNCIL: { motions: ["overview/motions"] },
      "Technical Committee": { techCommProposals: ["overview/tc-motions"] },
    },
  });
});

it("skips both hidden motion lists on Polkadot even when the modules are enabled", async () => {
  chain = "polkadot";
  getChainSettings.mockReturnValue({
    modules: {
      council: { archived: true },
      technicalCommittee: { archived: true },
      discussions: true,
    },
  });
  const { props } = await fetchHomePageProps();
  expect(paths()).toEqual([
    "overview/discussions",
    "overview/recent/summary",
    "overview/summary",
  ]);
  expect(props.recentProposals).toEqual({
    discussions: { subsquare: "overview/discussions" },
  });
});

it("skips home requests on Asset Hub", async () => {
  isAssetHubChain.mockReturnValue(true);
  expect(await fetchHomePageProps()).toEqual({});
  expect(backendApi.fetch).not.toHaveBeenCalled();
});

it("keeps empty fallbacks and skips disabled integrations and inactive tabs", async () => {
  getChainSettings.mockReturnValue({
    modules: { discussions: true, treasury: true },
  });
  backendApi.fetch.mockResolvedValue({ error: { status: 503 } });
  const { props } = await fetchHomePageProps();
  expect(paths()).toEqual([
    "overview/discussions",
    "overview/recent/summary",
    "overview/summary",
  ]);
  expect(props).toMatchObject({
    summary: {},
    overviewSummary: {},
    recentSummary: {},
    forumCategories: { items: [] },
    forumLatestTopics: { items: [] },
  });
  expect(props.recentProposals).toStrictEqual({
    discussions: { subsquare: {} },
  });
});

it("preserves Collectives sections and selects the first active Alliance tab", async () => {
  isCollectivesChain.mockReturnValue(true);
  getChainSettings.mockReturnValue({
    modules: { fellowship: true, alliance: true },
  });
  backendApi.fetch.mockImplementation(async (path) => ({
    result:
      path === "overview/recent/summary"
        ? { alliance: [{ value: "allianceAnnouncements", activeCount: 1 }] }
        : path,
  }));
  const { props } = await fetchHomePageProps();
  expect(props.recentProposals).toEqual({
    fellowship: "overview/fellowship",
    ALLIANCE: { allianceAnnouncements: "overview/alliance-announcements" },
    fellowshipTreasury: { spends: "overview/fellowship/treasury-spends" },
  });
});

it("keeps the community lists specific to Shibuya and Astar", async () => {
  getChainSettings.mockReturnValue({
    modules: { communityCouncil: true, communityTreasury: true },
  });
  expect((await fetchHomePageProps()).props.recentProposals).toEqual({});
  isShibuyaChain.mockReturnValue(true);
  expect((await fetchHomePageProps()).props.recentProposals).toEqual({
    "COMMUNITY COUNCIL": { communityMotions: "overview/community-motions" },
    "COMMUNITY TREASURY": {
      proposals: "overview/community-treasury-proposals",
    },
  });
});

it("uses overview counts on Kintsugi without waiting for recent counts or fetching tracks and forum", async () => {
  getChainSettings.mockReturnValue({
    modules: {
      democracy: true,
      technicalCommittee: true,
      financialCouncil: true,
    },
  });
  const pending = Promise.withResolvers();
  const overview = { democracy: [{ value: "referenda", activeCount: 2 }] };
  backendApi.fetch.mockImplementation(async (path) => {
    if (path === "overview/recent/summary") return pending.promise;
    return { result: path === "overview/summary" ? overview : path };
  });
  const page = fetchKintsugiHomePageProps();
  await vi.waitFor(() =>
    expect(paths()).toEqual([
      "overview/democracy-referenda",
      "overview/financial-motions",
      "overview/recent/summary",
      "overview/summary",
      "overview/tc-motions",
    ]),
  );
  pending.resolve({ result: null });
  expect(await page).toEqual({
    props: {
      summary: overview,
      overviewSummary: overview,
      recentSummary: {},
      recentProposals: {
        democracy: { referenda: "overview/democracy-referenda" },
        "Technical Committee": { techCommProposals: "overview/tc-motions" },
        "FINANCIAL COUNCIL": { financialMotions: "overview/financial-motions" },
      },
    },
  });
});
