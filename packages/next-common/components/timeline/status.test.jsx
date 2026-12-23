import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { createMotionTimelineData } from "next-common/utils/pages/timeline/motion";
import { createReferendumTimelineData } from "next-common/utils/pages/timeline/referendum";
import { getReferendumTimeline } from "next-common/utils/democracy/referendum/timeline";
import useReferendumTimelineData from "next-common/hooks/pages/timelineData/useReferendumTimelineData";
import businessCategory from "next-common/utils/consts/business/category";
import Tag from "../tags/state/tag";
import Timeline from "./index";

vi.mock("next-common/components/links/explorerLinks", () => ({
  default: () => null,
}));
vi.mock("next-common/assets/imgs/icons/arrow-triangle-up.svg", () => ({
  default: () => null,
}));
vi.mock("next-common/components/tooltip", () => ({
  default: ({ children, content }) => <span title={content}>{children}</span>,
}));
vi.mock("next-common/components/tags/state/styled", () => ({
  MotionTag: "motion-tag",
  StartTag: "start-tag",
  ClosedTag: "closed-tag",
  PositiveTag: "positive-tag",
  NegativeTag: "negative-tag",
  ActiveTag: "active-tag",
  QueueingTag: "queueing-tag",
}));
vi.mock("next-common/components/timelineMotionVoting", () => ({
  default: () => null,
}));
vi.mock("next-common/components/collective/AyeNay", () => ({
  default: () => null,
}));
vi.mock(
  "next-common/components/pages/components/timelineReferendumVote",
  () => ({ default: () => null }),
);
vi.mock("next-common/components/user/addressUser", () => ({
  default: () => null,
}));
vi.mock("next-common/components/values/symbolBalance", () => ({
  default: () => null,
}));
vi.mock("next-common/context/post", () => ({
  useOnchainData: () => ({}),
  useTimelineData: () => [
    { name: "Executed", indexer, args: { result: { ok: null } } },
  ],
}));
vi.mock("next-common/utils", () => ({ cn: () => "" }));

const indexer = { blockTime: 1000, blockHeight: 0 };

it("keeps category-based tags on bounty cards and child bounty lists", () => {
  const html = renderToStaticMarkup(
    <>
      <Tag category={businessCategory.treasuryBounties} state="Approved" />
      <Tag category={businessCategory.multiAssetBounties} state="Created" />
      <Tag category={businessCategory.treasuryChildBounties} state="Added" />
    </>,
  );
  expect(html).toContain("<positive-tag>Approved</positive-tag>");
  expect(html).toContain("<start-tag>Created</start-tag>");
  expect(html).toContain("<start-tag>Added</start-tag>");
});

it("uses the supplied age, skips missing states and falls back to a closed tag", () => {
  const html = renderToStaticMarkup(
    <Timeline
      data={[
        {
          time: "then",
          timeAgo: "at request time",
          status: { value: "Unknown" },
        },
        { status: { value: "", link: "/unused" } },
        {},
      ]}
    />,
  );
  expect(html).toMatch(/title="at request time"/);
  expect(html).toContain("<closed-tag>Unknown</closed-tag>");
  expect(html).not.toContain("/unused");
});

it("links nested motions and referendums and preserves execution and vote results", () => {
  const motion = createMotionTimelineData(
    {
      indexer,
      index: 0,
      hash: "0xabc",
      timeline: [
        { method: "Proposed", indexer },
        { method: "Voted", indexer, args: { approve: true } },
        { method: "Executed", indexer, args: { dispatchResult: true } },
      ],
    },
    true,
    "/alliance/motions",
  );
  const referendum = createReferendumTimelineData(
    {
      referendumIndex: 0,
      timeline: [
        { method: "Started", indexer },
        { method: "NotPassed", indexer },
      ],
    },
    true,
    "/democracy/referenda",
  );
  const html = renderToStaticMarkup(<Timeline data={[motion, referendum]} />);
  expect(html).toMatch(
    /<motion-tag><a href="\/alliance\/motions\/0_0xabc">Motion #0<\/a>/,
  );
  expect(html).toContain("<motion-tag>Vote</motion-tag>");
  expect(html).toContain(">Executed</positive-tag>");
  expect(html).toMatch(
    /<motion-tag><a href="\/democracy\/referenda\/0">Referendum #0<\/a>/,
  );
  expect(html).toContain("<negative-tag>NotPassed</negative-tag>");
});

it("passes execution and approval arguments to the OpenGov and Democracy tags", () => {
  function Referendums() {
    const democracy = getReferendumTimeline([
      { name: "Finished", indexer, args: { approved: true } },
      { name: "Executed", indexer, args: { result: false } },
    ]);
    return <Timeline data={[...useReferendumTimelineData(), ...democracy]} />;
  }
  const html = renderToStaticMarkup(<Referendums />);
  expect(html).toContain("<positive-tag>Executed</positive-tag>");
  expect(html).toContain("<positive-tag>Finished</positive-tag>");
  expect(html).toContain("<negative-tag>Executed</negative-tag>");
});
