import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, expect, it, vi } from "vitest";
import { useRouter } from "next/router";
import Tabs from "next-common/components/tabs";
import PostDetailTabs from "./postDetailTabs";

vi.mock("next/router", () => ({ useRouter: vi.fn() }));
vi.mock("next-common/components/tabs", () => ({ default: vi.fn(() => null) }));
vi.mock("next-common/lib/dynamic/clientOnly", () => ({
  default: () => () => null,
}));
vi.mock("next-common/hooks/useTabSwitch", () => ({
  useTimelineTabSwitch: () => ({ component: null, isCompact: true }),
}));

const metadata = <span data-testid="metadata" />;
const timelineData = [{ indexer: { blockTime: 1 } }];
const leadingTabs = [
  { value: "business", label: "Business", content: <span>business</span> },
  { value: "call", label: "Call", content: <span>call</span> },
];

function render(query = {}) {
  useRouter.mockReturnValue({ query: { id: "0", ...query }, replace: vi.fn() });
  renderToStaticMarkup(
    <PostDetailTabs
      leadingTabs={leadingTabs}
      metadata={metadata}
      timelineData={timelineData}
    />,
  );
  return Tabs.mock.calls.at(-1)[0];
}

beforeEach(() => {
  vi.clearAllMocks();
});

it("only mounts the active default tab and defers hidden leading, metadata and timeline tabs", () => {
  const { tabs, activeTabValue } = render();
  expect(activeTabValue).toBe("business");
  expect(tabs.map((tab) => [tab.value, tab.lazy])).toEqual([
    ["business", false],
    ["call", true],
    ["metadata", true],
    ["timeline", true],
  ]);
});

it.each([["metadata"], ["timeline"], ["call"]])(
  "keeps a direct %s tab link rendered while deferring the others",
  (tab) => {
    const { tabs, activeTabValue } = render({ tab });
    expect(activeTabValue).toBe(tab);
    expect(
      tabs.filter((item) => item.lazy === false).map((item) => item.value),
    ).toEqual([tab]);
  },
);

it("falls back to the first tab for unknown values and preserves explicit lazy flags", () => {
  useRouter.mockReturnValue({
    query: { id: "0", tab: "unknown" },
    replace: vi.fn(),
  });
  const trailingTab = {
    value: "statistics",
    label: "Statistics",
    lazy: true,
    content: <span>statistics</span>,
  };
  renderToStaticMarkup(
    <PostDetailTabs
      metadata={metadata}
      timelineData={timelineData}
      trailingTab={trailingTab}
    />,
  );
  const { tabs, activeTabValue } = Tabs.mock.calls.at(-1)[0];
  expect(activeTabValue).toBe("metadata");
  expect(tabs.map((tab) => [tab.value, tab.lazy])).toEqual([
    ["metadata", false],
    ["timeline", true],
    ["statistics", true],
  ]);
});
