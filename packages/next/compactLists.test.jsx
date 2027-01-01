import { beforeEach, expect, it, vi } from "vitest";
import { backendApi } from "next-common/services/nextApi";
import normalizeReferendum from "next-common/utils/gov2/list/normalizeReferendaListItem";
import { getServerSideProps as referenda } from "./pages/referenda";
import { getServerSideProps as children } from "./pages/treasury/child-bounties";
import { getServerSideProps as multiAsset } from "./pages/treasury/multi-asset-child-bounties";

vi.mock("next-common/lib", () => ({ withCommonProps: (load) => load }));
vi.mock("next-common/services/nextApi", () => ({
  backendApi: { fetch: vi.fn() },
}));
vi.mock("next-common/utils/constants", () => ({
  defaultPageSize: 25,
  EmptyList: { items: [], total: 0 },
}));
vi.mock("next-common/services/serverSide", () => ({
  fetchOpenGovTracksProps: async () => ({ tracks: [] }),
}));
vi.mock("next-common/services/serverSide/menuActiveCounts", () => ({
  fetchMenuActiveCountsProps: async () => ({ menuActiveCounts: {} }),
}));
vi.mock("next-common/services/serverSide/overviewSummary", () => ({}));

vi.mock("next-common/components/layout/referendaLayout", () => ({}));
vi.mock("next-common/components/referenda/list", () => ({}));
vi.mock(
  "next-common/components/referenda/trackPanel/referendaTrackPanel",
  () => ({}),
);
vi.mock("next-common/components/layout/ListLayout", () => ({}));
vi.mock("next-common/context/treasury", () => ({}));
vi.mock("next-common/components/dropdownFilter/context", () => ({}));
vi.mock("next-common/utils/viewfuncs", () => ({}));
vi.mock(
  "next-common/utils/viewfuncs/treasury/normalizeMultiAssetChildBountyListItem",
  () => ({}),
);
vi.mock(
  "next-common/components/postList/treasuryChildBountiesPostList",
  () => ({}),
);
vi.mock(
  "next-common/components/postList/multiAssetChildBountiesPostList",
  () => ({}),
);
vi.mock(
  "next-common/components/summary/treasuryChildBountiesSummary",
  () => ({}),
);
vi.mock(
  "next-common/components/summary/multiAssetChildBountiesSummary",
  () => ({}),
);

beforeEach(() => vi.resetAllMocks());

it("requests compact referenda while keeping filters and the track fallback", async () => {
  const post = {
    referendumIndex: 0,
    onchainData: {
      track: 0,
      trackInfo: { name: "root" },
      state: { name: "Deciding" },
    },
  };
  backendApi.fetch
    .mockResolvedValueOnce({ result: { items: [post] } })
    .mockResolvedValueOnce({ result: { total: 42 } })
    .mockResolvedValueOnce({
      result: [{ id: 0, name: "root", minSupport: {} }],
    });

  const { props } = await referenda({
    query: { page: "2", sort: "index_desc", status: "deciding" },
  });

  expect(backendApi.fetch).toHaveBeenCalledWith(
    "gov2/referendums",
    expect.objectContaining({
      page: "2",
      pageSize: 25,
      simple: true,
      view: "list",
      sort: "index_desc",
      status: "Deciding",
    }),
  );
  expect(props.tracksDetail).toEqual([{ id: 0, name: "root" }]);
  expect(normalizeReferendum(props.posts.items[0], props.tracks)).toMatchObject(
    {
      trackName: "root",
      status: "Deciding",
      detailLink: "/referenda/0",
      title: "[Root] Referendum #0",
    },
  );
});

it.each([
  ["treasury/child-bounties", children],
  ["treasury/multi-asset-child-bounties", multiAsset],
])("%s keeps pagination and parent zero in compact mode", async (url, load) => {
  const list = { items: [], page: 2, pageSize: 10, total: 20 };
  backendApi.fetch.mockResolvedValue({ result: list });
  const { props } = await load({
    query: {
      page: "2",
      page_size: "10",
      parentBountyId: "0",
      status: "claimed",
    },
  });

  expect(backendApi.fetch).toHaveBeenCalledWith(url, {
    page: "2",
    pageSize: "10",
    parent: "0",
    status: "Claimed",
    simple: true,
    view: "list",
  });
  expect(props.filtered).toBe(true);
  expect(props.bounties).toEqual(list);
});
