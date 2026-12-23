import AnnouncementTag from "next-common/components/tags/state/announcement";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import Tabs from "next-common/components/tabs";
import AnnouncementTabs from "./tabs";

vi.mock("next/router", () => ({
  useRouter: () => ({ query: { tab: "metadata" } }),
}));
vi.mock("next-common/components/tabs", () => ({ default: vi.fn(() => null) }));
vi.mock("next-common/hooks/useTabSwitch", () => ({
  useTimelineTabSwitch: () => ({ isCompact: true }),
}));
vi.mock("next-common/lib/dynamic/clientOnly", () => ({
  default: () => () => null,
}));
vi.mock("next-common/components/alliance/ipfsCidWithLink", () => ({
  default: ({ cid }) => cid,
}));
vi.mock("next-common/utils/pages/timeline/motion", () => ({
  createMotionTimelineData: (motion, linkable, prefix) =>
    motion.timeline.map(({ indexer }) => ({ indexer, linkable, prefix })),
}));

function render(props) {
  renderToStaticMarkup(<AnnouncementTabs {...props} />);
  const { tabs, activeTabValue } = Tabs.mock.calls.at(-1)[0];
  expect(tabs).toHaveLength(1);
  expect(activeTabValue).toBe("timeline");
  const timeline = tabs[0].content.props.children.at(-1).props;
  expect(timeline).toMatchObject({ compact: true, indent: false });
  expect(tabs[0].activeCount).toBe(timeline.data.length);
  return timeline.data;
}
it("combines announcement and linked motion rows without mutating source events", () => {
  const timeline = Object.freeze([
    { method: "Removed", indexer: { blockTime: 9 } },
    { name: "Announced", args: { cid: "bafy1" }, indexer: { blockTime: 3 } },
  ]);
  const motion = {
    timeline: [{ method: "Executed", indexer: { blockTime: 2 } }],
  };
  const rows = render({ cid: "bafy1", motion, timeline });
  expect(rows.map((row) => row.indexer.blockTime)).toEqual([2, 3, 9]);
  expect(rows[0]).toMatchObject({
    linkable: true,
    prefix: "/alliance/motions",
  });
  expect(rows[1].status).toEqual({
    value: "Announced",
    Tag: AnnouncementTag,
  });
  expect(rows[2].data.cid.props.cid).toBe("bafy1");
  expect(timeline[0].method).toBe("Removed");
});
it("handles missing history and incomplete motion records", () => {
  expect(render({})).toEqual([]);
  expect(
    render({
      timeline: [null, {}],
      motion: { timeline: [{ method: "Proposed", indexer: { blockTime: 2 } }] },
    }),
  ).toEqual([]);
});
