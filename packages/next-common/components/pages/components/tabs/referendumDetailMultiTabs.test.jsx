import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { useRouter } from "next/router";
import { useOnchainData } from "next-common/context/post";
import Tabs from "next-common/components/tabs";
import ReferendumDetailMultiTabs from "./referendumDetailMultiTabs";

let votes = { failed: false };
vi.mock("react-redux", () => ({
  useSelector: (select) => select({ referendaVotes: votes }),
}));
vi.mock("next-common/utils", () => ({ isSameAddress: vi.fn() }));
vi.mock("next/router", () => ({ useRouter: vi.fn() }));
vi.mock("next-common/context/post", () => ({ useOnchainData: vi.fn() }));
vi.mock("next-common/context/chain", () => ({
  useChain: () => "polkadot",
  useChainSettings: () => ({ enablePapi: true }),
}));
vi.mock("next-common/utils/chain", () => ({ isPolkadotChain: () => true }));
vi.mock("next-common/hooks/referenda/useReferendumInfo", () => ({
  useReferendumInfo: () => ({}),
}));
vi.mock("next-common/hooks/referenda/useOgTrackerReferendumDetail", () => ({
  default: () => ({}),
}));
vi.mock("next-common/hooks/useTabSwitch", () => ({
  useTimelineTabSwitch: () => ({ isCompact: true }),
}));
vi.mock("next-common/hooks/pages/timelineData", () => ({
  useReferendumTimelineData: () => [{}, {}],
}));
vi.mock("next-common/components/tabs", () => ({ default: vi.fn(() => null) }));
vi.mock("next-common/lib/dynamic/clientOnly", () => ({
  default: () => () => null,
}));
vi.mock(
  "next-common/components/detail/detailMultiTabs/votesBubbleViewTabs",
  () => ({ default: () => null }),
);
vi.mock("./referendumCallTab", () => ({ default: () => null }));

it.each([null, []])(
  "only replaces vote charts when a failed read has no previous result (%j)",
  (allVotes) => {
    votes = { failed: true, allVotes };
    useRouter.mockReturnValue({ query: {} });
    useOnchainData.mockReturnValue({});
    renderToStaticMarkup(<ReferendumDetailMultiTabs />);
    const { tabs } = Tabs.mock.calls.at(-1)[0];
    for (const value of ["votes_bubble", "statistics"]) {
      const { content } = tabs.find((tab) => tab.value === value);
      expect(
        renderToStaticMarkup(content).includes("Failed to load votes"),
      ).toBe(allVotes === null);
    }
  },
);

it.each([
  [true, undefined, "call"],
  [false, undefined, "metadata"],
  [true, "metadata", "metadata"],
  [true, "timeline", "timeline"],
  [false, "timeline", "timeline"],
])(
  "defers only hidden metadata and timeline panels with call=%s and tab=%s",
  (hasCall, tab, active) => {
    votes = { failed: false };
    const replace = vi.fn();
    useRouter.mockReturnValue({ query: { id: "0", tab }, replace });
    useOnchainData.mockReturnValue({ proposal: { call: hasCall } });
    renderToStaticMarkup(<ReferendumDetailMultiTabs />);
    const { tabs, activeTabValue, onTabClick } = Tabs.mock.calls.at(-1)[0];
    expect(activeTabValue).toBe(active);
    const metadata = tabs.find((item) => item.value === "metadata");
    const timeline = tabs.find((item) => item.value === "timeline");
    expect(metadata.lazy).toBe(active !== "metadata");
    expect(timeline.lazy).toBe(active !== "timeline");
    expect(timeline.activeCount).toBe(2);
    onTabClick(timeline);
    expect(replace).toHaveBeenCalledWith(
      { query: { id: "0", tab: "timeline" } },
      null,
      { shallow: true },
    );
  },
);
