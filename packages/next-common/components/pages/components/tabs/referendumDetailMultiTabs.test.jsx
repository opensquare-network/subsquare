import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { useRouter } from "next/router";
import { useOnchainData } from "next-common/context/post";
import Tabs from "next-common/components/tabs";
import ReferendumDetailMultiTabs from "./referendumDetailMultiTabs";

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

it.each([
  [true, undefined, "call"],
  [false, undefined, "metadata"],
  [true, "metadata", "metadata"],
  [true, "timeline", "timeline"],
  [false, "timeline", "timeline"],
])(
  "defers only hidden metadata and timeline panels with call=%s and tab=%s",
  (hasCall, tab, active) => {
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
