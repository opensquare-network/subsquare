import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, expect, it, vi } from "vitest";
import { useRouter } from "next/router";
import Tabs from "next-common/components/tabs";
import FellowshipReferendaDetailMultiTabs from "./fellowshipReferendaDetailMultiTabs";
import AmbassadorReferendaDetailMultiTabs from "./ambassadorReferendaDetailMultiTabs";

let chain, onchainData;
vi.mock("next/router", () => ({ useRouter: vi.fn() }));
vi.mock("next-common/components/tabs", () => ({ default: vi.fn(() => null) }));
vi.mock("next-common/lib/dynamic/clientOnly", () => ({
  default: () => () => null,
}));
vi.mock("next-common/hooks/useTabSwitch", () => ({
  useTimelineTabSwitch: () => ({ component: null, isCompact: true }),
}));
vi.mock("next-common/hooks/pages/timelineData", () => ({
  useReferendumTimelineData: () => [{}, {}],
}));
vi.mock("next-common/hooks/referenda/useReferendumInfo", () => ({
  useReferendumInfo: () => ({}),
}));
vi.mock("next-common/context/post", () => ({
  useOnchainData: () => onchainData,
}));
vi.mock("next-common/context/chain", () => ({
  useChain: () => chain,
  useChainSettings: () => ({ enablePapi: true }),
}));
vi.mock("next-common/utils/chain", () => ({
  isCollectivesChain: () => chain === "collectives",
}));
vi.mock("./referendumCallTab", () => ({ default: () => null }));

const components = [
  ["fellowship", FellowshipReferendaDetailMultiTabs],
  ["ambassador", AmbassadorReferendaDetailMultiTabs],
];

function render(Component, query = {}) {
  useRouter.mockReturnValue({ query: { id: "0", ...query }, replace: vi.fn() });
  renderToStaticMarkup(<Component />);
  return Tabs.mock.calls.at(-1)[0];
}

beforeEach(() => {
  vi.clearAllMocks();
  chain = "kusama";
  onchainData = {};
});

it.each(components)(
  "defers hidden metadata and timeline tabs for %s",
  (_name, Component) => {
    onchainData = { proposal: { call: {} } };
    const { tabs, activeTabValue } = render(Component);
    expect(activeTabValue).toBe("call");
    expect(tabs.map((tab) => [tab.value, tab.lazy])).toEqual([
      ["call", true],
      ["metadata", true],
      ["timeline", true],
    ]);
  },
);

it.each(components)(
  "keeps the default metadata tab or direct timeline link mounted for %s",
  (_name, Component) => {
    const metadata = render(Component);
    expect(metadata.activeTabValue).toBe("metadata");
    expect(metadata.tabs.map((tab) => [tab.value, tab.lazy])).toEqual([
      ["metadata", false],
      ["timeline", true],
    ]);

    const timeline = render(Component, { tab: "timeline" });
    expect(timeline.activeTabValue).toBe("timeline");
    expect(timeline.tabs.map((tab) => [tab.value, tab.lazy])).toEqual([
      ["metadata", true],
      ["timeline", false],
    ]);
  },
);

it("defers hidden metadata and timeline when a direct metadata link is opened with a call", () => {
  onchainData = { proposal: { inline: {} } };
  const { tabs, activeTabValue } = render(FellowshipReferendaDetailMultiTabs, {
    tab: "metadata",
  });
  expect(activeTabValue).toBe("metadata");
  expect(tabs.map((tab) => [tab.value, tab.lazy])).toEqual([
    ["call", true],
    ["metadata", false],
    ["timeline", true],
  ]);
});

it("adds the deferred curves tab on Collectives fellowship", () => {
  chain = "collectives";
  const { tabs } = render(FellowshipReferendaDetailMultiTabs);
  expect(tabs.find((tab) => tab.value === "curves").lazy).toBe(true);
});
