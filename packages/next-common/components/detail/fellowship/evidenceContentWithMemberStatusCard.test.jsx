import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { useTimelineData } from "next-common/context/post";
import EvidenceContentWithMemberStatusCard from "./evidenceContentWithMemberStatusCard";

vi.mock("next-common/context/post", () => ({ useTimelineData: vi.fn() }));
vi.mock("next-common/context/collectives/collectives", () => ({
  useCoreFellowshipParams: () => ({}),
}));
vi.mock(
  "next-common/context/post/fellowship/useReferendumFellowshipMember",
  () => ({
    useReferendumFellowshipMember: () => ({ member: {}, isLoading: false }),
  }),
);
vi.mock(
  "next-common/components/collectives/core/evidenceContent/memberStatusCard",
  () => ({
    default: () => <div>Current member status</div>,
  }),
);

function renderEvidence(timeline) {
  useTimelineData.mockReturnValue(timeline);
  return renderToStaticMarkup(
    <EvidenceContentWithMemberStatusCard>
      <p>Evidence</p>
    </EvidenceContentWithMemberStatusCard>,
  );
}

describe("Fellowship referendum evidence", () => {
  it("shows current member status alongside evidence during voting", () => {
    const html = renderEvidence([{ name: "Deciding" }]);
    expect(html).toContain("Current member status");
    expect(html).toContain("Evidence");
  });

  it.each([
    "Approved",
    "Rejected",
    "TimedOut",
    "Cancelled",
    "Killed",
    "Confirmed",
  ])("keeps evidence but hides current member status after %s", (name) => {
    const html = renderEvidence([{ name, indexer: { blockHeight: 321 } }]);
    expect(html).not.toContain("Current member status");
    expect(html).toContain("Evidence");
  });
});
