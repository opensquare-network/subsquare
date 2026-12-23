import {
  BountyTag,
  ChildBountyTag,
  MultiAssetBountyTag,
  MultiAssetChildBountyTag,
} from "next-common/components/tags/state/treasury";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, expect, it, vi } from "vitest";
import { useRouter } from "next/router";
import { usePageProps } from "next-common/context/page";
import { usePost } from "next-common/context/post";
import Tabs from "next-common/components/tabs";
import TreasuryBountiesDetailMultiTabs from "./treasuryBountiesDetailMultiTabs";
import MultiAssetBountiesDetailMultiTabs from "./multiAssetBountiesDetailMultiTabs";
import TreasuryChildBountiesDetailMultiTabs from "./treasuryChildBountiesDetailMultiTabs";
import MultiAssetChildBountiesDetailMultiTabs from "./multiAssetChildBountiesDetailMultiTabs";

vi.mock("next-common/components/tooltip", () => ({
  default: ({ children }) => children,
}));

vi.mock("next/router", () => ({ useRouter: vi.fn() }));
vi.mock("next-common/context/page", () => ({ usePageProps: vi.fn() }));
vi.mock("next-common/context/post", () => ({
  usePost: vi.fn(),
  useOnchainData: () => usePost().onchainData,
  usePostOnChainData: () => usePost().onchainData,
}));
vi.mock("next-common/components/styled/anchor", () => ({ default: "a" }));
vi.mock("next-common/components/treasury/common/countdown", () => ({
  default: () => null,
}));
vi.mock("next-common/context/chain", () => ({ useChain: () => "polkadot" }));
vi.mock("next-common/components/tabs", () => ({ default: vi.fn(() => null) }));
vi.mock("next-common/lib/dynamic/clientOnly", () => ({
  default: () => () => null,
}));
vi.mock("next-common/hooks/useTabSwitch", () => ({
  useTimelineTabSwitch: () => ({ isCompact: false }),
}));
vi.mock("next-common/components/values/symbolBalance", () => ({
  default: () => null,
}));
vi.mock("next-common/components/user/addressUser", () => ({
  default: () => null,
}));
vi.mock(
  "next-common/components/treasury/multiAssetBounty/assetDisplay",
  () => ({ default: () => null }),
);
vi.mock("next-common/utils/xcm/address", () => ({
  extractAddressFromXcmAccountLocation: vi.fn(),
}));
vi.mock("next-common/utils/pages/timeline/motion", () => ({
  createMotionTimelineData: (motion) => motion.timeline,
}));
vi.mock("../bounty/bountyStatistics", () => ({ default: () => null }));

beforeEach(() => {
  vi.clearAllMocks();
  useRouter.mockReturnValue({ query: { id: "0" }, replace: vi.fn() });
  usePageProps.mockReturnValue({
    childBounties: { total: 0 },
    statistics: null,
  });
  usePost.mockReturnValue({
    bountyIndex: 0,
    onchainData: { meta: { value: 42 } },
  });
});

it.each([TreasuryBountiesDetailMultiTabs, MultiAssetBountiesDetailMultiTabs])(
  "defers hidden charts and server renders direct statistics links for %s",
  (Component) => {
    const childBounties = { total: 3, items: [] };
    usePageProps.mockReturnValue({ childBounties, statistics: { total: 2 } });
    renderToStaticMarkup(<Component />);
    const { tabs, activeTabValue, onTabClick } = Tabs.mock.calls[0][0];
    expect(activeTabValue).toBe("child_bounties");
    expect(tabs.map((tab) => tab.value)).toEqual([
      "child_bounties",
      "metadata",
      "timeline",
      "statistics",
    ]);
    expect(tabs[0].content.props.childBounties).toBe(childBounties);
    expect(tabs.map((tab) => tab.lazy)).toEqual([false, true, true, true]);
    onTabClick(tabs[2]);
    expect(useRouter.mock.results[0].value.replace).toHaveBeenCalledWith(
      { query: { id: "0", tab: "timeline" } },
      null,
      { shallow: true },
    );
    useRouter.mockReturnValue({ query: { id: "0", tab: "statistics" } });
    renderToStaticMarkup(<Component />);
    const direct = Tabs.mock.calls.at(-1)[0];
    expect(direct.activeTabValue).toBe("statistics");
    expect(direct.tabs.map((tab) => tab.lazy)).toEqual([
      true,
      true,
      true,
      false,
    ]);
  },
);

it.each([
  [TreasuryBountiesDetailMultiTabs, "Propose Bounty", BountyTag],
  [MultiAssetBountiesDetailMultiTabs, "proposeBounty", MultiAssetBountyTag],
  [TreasuryChildBountiesDetailMultiTabs, "proposeBounty", ChildBountyTag],
  [
    MultiAssetChildBountiesDetailMultiTabs,
    "proposeBounty",
    MultiAssetChildBountyTag,
  ],
])(
  "only renames proposeBounty for a standard bounty in %s",
  (Component, label, Tag) => {
    usePost.mockReturnValue({
      onchainData: {
        timeline: [
          {
            name: "proposeBounty",
            args: { value: 0 },
            indexer: { blockTime: 1 },
          },
        ],
      },
    });
    renderToStaticMarkup(<Component />);
    const { tabs } = Tabs.mock.calls[0][0];
    const [row] = tabs[1].content.props.children[1].props.data;
    expect(row.status).toEqual({ value: label, Tag });
  },
);

it("defaults to metadata and excludes empty motion timelines", () => {
  usePost.mockReturnValue({
    bountyIndex: 0,
    onchainData: {
      timeline: [
        { method: "BountyClaimed", args: {}, indexer: { blockTime: 2 } },
      ],
      motions: [
        { timeline: [] },
        { timeline: [{ indexer: { blockTime: 1 } }] },
      ],
    },
  });
  renderToStaticMarkup(<TreasuryBountiesDetailMultiTabs />);
  const { tabs, activeTabValue } = Tabs.mock.calls[0][0];
  expect(activeTabValue).toBe("metadata");
  expect(tabs.map((tab) => tab.value)).toEqual(["metadata", "timeline"]);
  expect(tabs.map((tab) => tab.lazy)).toEqual([false, true]);
  expect(tabs[0].content.props.id).toBe(0);
  expect(tabs[1].activeCount).toBe(2);
  expect(tabs[1].content.props.children[1].props.indent).toBe(true);
});

it("keeps the indexed multi-asset value available after storage removal and honors the tab URL", () => {
  useRouter.mockReturnValue({ query: { id: "0", tab: "timeline" } });
  usePost.mockReturnValue({
    bountyIndex: 0,
    onchainData: {
      meta: null,
      value: "42000000",
      assetKind: "USDC",
      address: "account",
      description: "Rewards",
      timeline: [
        {
          method: "BountyPayoutProcessed",
          args: {},
          indexer: { blockTime: 1 },
        },
      ],
    },
  });
  renderToStaticMarkup(<MultiAssetBountiesDetailMultiTabs />);
  const { tabs, activeTabValue } = Tabs.mock.calls[0][0];
  expect(activeTabValue).toBe("timeline");
  expect(tabs.map((tab) => tab.lazy)).toEqual([true, false]);
  expect(tabs[0].content.props).toEqual({
    id: 0,
    meta: { value: "42000000" },
    assetKind: "USDC",
    address: "account",
    description: "Rewards",
  });
  expect(tabs[1].activeCount).toBe(1);
});

it.each([
  [TreasuryChildBountiesDetailMultiTabs, "Added", "/treasury/bounties/0"],
  [
    MultiAssetChildBountiesDetailMultiTabs,
    "ChildBountyCreated",
    "/treasury/multi-asset-bounties/0",
  ],
])(
  "keeps zero indices and indexed fields for %s after storage removal",
  (Component, method, parentPath) => {
    useRouter.mockReturnValue({ query: { id: "0_0_42", tab: "timeline" } });
    usePost.mockReturnValue({
      index: 0,
      parentBountyId: 0,
      onchainData: {
        meta: null,
        value: "0",
        assetKind: "USDC",
        address: "account",
        timeline: [
          { method, args: { parentBountyId: 0 }, indexer: { blockTime: 1 } },
        ],
      },
    });
    renderToStaticMarkup(<Component />);
    const { tabs, activeTabValue } = Tabs.mock.calls[0][0];
    expect(activeTabValue).toBe("timeline");
    expect(tabs.map((tab) => tab.value)).toEqual(["metadata", "timeline"]);
    expect(tabs.map((tab) => tab.lazy)).toEqual([true, false]);
    expect(tabs[0].content.props).toMatchObject({
      id: 0,
      meta: { parentBounty: 0, value: "0" },
      address: "account",
    });
    const timeline = tabs[1].content.props.children[1].props.data;
    expect(timeline[0].data.parentBountyId.props.href).toBe(parentPath);
  },
);
