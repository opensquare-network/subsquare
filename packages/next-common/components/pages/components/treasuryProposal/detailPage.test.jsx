// @vitest-environment jsdom
import { TreasuryTag } from "next-common/components/tags/state/treasury";
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { backendApi } from "next-common/services/nextApi";
import {
  usePost,
  usePostResource,
  usePostTitle,
} from "next-common/context/post";
import { useCommentBehavior } from "next-common/context/post/commentBehavior";
import useBreadcrumbs from "next-common/components/layout/DetailLayout/useBreadcrumbs";
import TreasuryProposalNavigation from "next-common/components/detail/navigation/treasuryProposalNavigation";
import CheckUnFinalizedBase from "next-common/components/checkUnFinalizedBase";
import TreasuryProposalDetailPage from "./detailPage";
import treasuryPallets from "next-common/utils/treasury/pallets";
import useTreasuryTimelineData from "./useTimelineData";
import TreasuryProposalsDetailMultiTabs from "../tabs/treasuryProposalsDetailMultiTabs";
import DetailTabs from "next-common/components/tabs";

vi.mock("next-common/components/tooltip", () => ({
  default: ({ children }) => children,
}));

vi.mock("next/router", () => ({
  useRouter: () => ({ query: { id: "0", tab: "timeline" } }),
}));
vi.mock("next-common/components/tabs", () => ({ default: vi.fn(() => null) }));
vi.mock("next-common/lib/dynamic/clientOnly", () => ({
  default: () => () => null,
}));
vi.mock("next-common/hooks/useTabSwitch", () => ({
  useTimelineTabSwitch: () => ({ isCompact: true }),
}));

vi.mock("next-common/context/page", () => ({
  usePageProperties: () => ({}),
  usePageProps: () => ({ id: "9" }),
}));
vi.mock("next-common/services/nextApi", () => ({
  backendApi: { fetch: vi.fn() },
}));
vi.mock("react-redux", () => ({ useSelector: () => 6000 }));
vi.mock("next-common/store/reducers/chainSlice", () => ({
  blockTimeSelector: vi.fn(),
}));
vi.mock("next-common/components/layout/DetailLayout", () => ({
  default: ({ children }) => children,
}));
vi.mock("next-common/components/detail/maybeSimaContent", () => ({
  default: ({ children }) => children,
}));
vi.mock("next-common/components/detail/common/contentWithComment", () => ({
  default: ({ children }) => children,
}));
vi.mock("next-common/components/detail/treasury/proposal", () => ({
  default: () => <TreasuryProposalNavigation />,
}));
vi.mock("next-common/components/detail/navigation/navigators", () => ({
  NavigationWrapper: "div",
}));
vi.mock("next-common/assets/imgs/icons/arrow-triangle-right.svg", () => ({
  default: () => null,
}));
vi.mock("next-common/components/link", () => ({ default: "a" }));
vi.mock("next-common/components/values/symbolBalance", () => ({
  default: () => null,
}));
vi.mock("next-common/components/user/addressUser", () => ({
  default: () => null,
}));
vi.mock("next-common/utils/pages/timeline/motion", () => ({
  createMotionTimelineData: (motion, linkable, base) => [
    {
      indexer: motion.indexer,
      status: { link: linkable && `${base}/${motion.index}` },
    },
  ],
}));
vi.mock("next-common/utils/pages/timeline/referendum", () => ({
  createReferendumTimelineData: vi.fn(),
}));
vi.mock(
  "next-common/components/detail/navigation/common/referendaReferendumLink",
  () => ({
    default: ({ referendumIndex }) => (
      <a href={`/referenda/${referendumIndex}`} />
    ),
  }),
);
vi.mock("next-common/components/checkUnFinalizedBase", () => ({
  default: vi.fn(() => null),
}));

function Tabs() {
  const post = usePost();
  const resource = usePostResource();
  const { mode } = useCommentBehavior();
  const breadcrumbs = useBreadcrumbs();
  const title = usePostTitle();
  const timeline = useTreasuryTimelineData(post.onchainData);
  return (
    <section
      data-comment-mode={mode}
      data-share={resource.capabilities.getShareText(post)}
      data-path={breadcrumbs[1].path}
      data-section={breadcrumbs[0].content}
      data-timeline={JSON.stringify(timeline)}
    >
      {breadcrumbs[2].content} {title}
    </section>
  );
}

let root, container;
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.useFakeTimers();
  container = document.createElement("div");
  root = createRoot(container);
  backendApi.fetch.mockResolvedValue({});
});

afterEach(() => {
  act(() => root.unmount());
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

function proposal(state, data = {}) {
  return {
    _id: "post-id",
    proposalIndex: 0,
    title: "Grant",
    onchainData: { proposalIndex: 0, state: { state }, ...data },
  };
}

function render(pallet, detail) {
  act(() =>
    root.render(
      <TreasuryProposalDetailPage pallet={pallet} detail={detail}>
        <Tabs />
      </TreasuryProposalDetailPage>,
    ),
  );
}

describe.each([
  [
    treasuryPallets.standard,
    "Treasury",
    "treasury/proposals",
    "/referenda/0",
    "[polkadot] Treasury proposal #0:Grant",
  ],
  [
    treasuryPallets.community,
    "CommunityTreasury",
    "community-treasury/proposals",
    "/community-council/motions/0",
    "[polkadot] Grant",
  ],
])("%s proposal detail", (pallet, storage, path, link, share) => {
  it("keeps the proposal metadata, compact mode and timeline deep link", () => {
    const detail = proposal("Awarded", {
      timeline: [{ name: "SpendApproved", indexer: { blockTime: 1 } }],
    });
    act(() =>
      root.render(
        <TreasuryProposalDetailPage pallet={pallet} detail={detail}>
          <TreasuryProposalsDetailMultiTabs />
        </TreasuryProposalDetailPage>,
      ),
    );
    const { tabs, activeTabValue } = DetailTabs.mock.calls[0][0];
    expect(activeTabValue).toBe("timeline");
    expect(tabs.map((tab) => tab.value)).toEqual(["metadata", "timeline"]);
    expect(tabs[0].content.props.treasuryProposal).toBe(detail.onchainData);
    expect(tabs[1].content.props.children[1].props).toMatchObject({
      data: [{ status: { Tag: TreasuryTag, value: "Approved" } }],
      compact: true,
      indent: false,
    });
  });

  it("uses the pallet for navigation, comments, share text, breadcrumbs and polling", async () => {
    render(
      pallet,
      proposal("Proposed", {
        gov2Referendum: 0,
        communityMotions: [{ index: 0 }],
      }),
    );
    expect(container.querySelector("a").getAttribute("href")).toBe(link);
    const tabs = container.querySelector("section");
    expect(tabs.dataset).toMatchObject({
      commentMode: "discussion",
      share,
      path: `/${path}`,
    });
    expect(tabs.textContent).toBe("#0 Grant");
    backendApi.fetch.mockResolvedValueOnce({ result: proposal("Awarded") });
    await act(async () => vi.advanceTimersByTimeAsync(6000));
    expect(backendApi.fetch.mock.calls[0][0]).toBe(`${path}/0`);
    await act(async () => vi.advanceTimersByTimeAsync(12000));
    expect(backendApi.fetch).toHaveBeenCalledTimes(1);
  });

  it.each(["Awarded", "Rejected", "Removed"])(
    "does not poll %s proposals",
    async (state) => {
      render(pallet, proposal(state));
      await vi.advanceTimersByTimeAsync(12000);
      expect(backendApi.fetch).not.toHaveBeenCalled();
    },
  );

  it("preserves the untitled proposal fallback and hides missing links", () => {
    render(pallet, { ...proposal("Proposed"), title: ["legacy"] });
    const fallback =
      pallet === treasuryPallets.standard
        ? "Untitled - treasury proposal #0"
        : "--";
    expect(container.querySelector("section").textContent).toBe(
      `#0 ${fallback}`,
    );
    expect(container.querySelector("a")).toBeNull();
  });

  it("respects a final flag for an unfamiliar state", async () => {
    render(pallet, proposal("Archived", { isFinal: true }));
    await vi.advanceTimersByTimeAsync(12000);
    expect(backendApi.fetch).not.toHaveBeenCalled();
  });

  it("labels spend approvals without adding a referendum for legacy proposals", () => {
    render(
      pallet,
      proposal("Approved", {
        timeline: [{ indexer: { blockTime: 1 }, name: "SpendApproved" }],
      }),
    );
    const { timeline } = container.querySelector("section").dataset;
    expect(JSON.parse(timeline).map(({ status }) => status.value)).toEqual([
      "Approved",
    ]);
  });

  it("uses the correct council for folded motions and skips empty timelines", () => {
    const indexer = { blockTime: 1 };
    render(
      pallet,
      proposal("Proposed", {
        timeline: [
          { indexer: { blockTime: 2 }, method: "Proposed", args: { index: 0 } },
        ],
        motions: [
          { indexer, index: 0, timeline: [{ indexer }] },
          { timeline: [] },
        ],
      }),
    );
    const { timeline, section } = container.querySelector("section").dataset;
    const community = pallet === treasuryPallets.community;
    expect(section).toBe(community ? "Community Treasury" : "Treasury");
    const rows = JSON.parse(timeline);
    expect(rows).toHaveLength(2);
    expect(rows[0][0].status.link).toBe(
      community ? "/community-council/motions/0" : "/council/motions/0",
    );
    expect(rows[1].status).toEqual({ value: "Proposed" });
  });

  it("checks the correct pallet and route while waiting for the post", async () => {
    render(pallet, null);
    expect(container.querySelector("section")).toBeNull();
    const { onChainDataFetcher, serverPostUrl, missingRetries } =
      CheckUnFinalizedBase.mock.lastCall[0];
    const checkPallet = vi.fn(() => true);
    const getValue = vi.fn();
    const signal = new AbortController().signal;
    await onChainDataFetcher(
      { query: { [storage]: { Proposals: { getValue } } } },
      checkPallet,
      signal,
    );
    expect(checkPallet).toHaveBeenCalledWith(storage, "Proposals");
    expect(getValue).toHaveBeenCalledWith(9, { at: "best", signal });
    expect(missingRetries).toBe(2);
    expect(serverPostUrl).toBe(`${path}/9`);
  });
});

it("keeps polling approved community proposals until the award is recorded", async () => {
  render(treasuryPallets.community, proposal("Approved", { isFinal: false }));
  backendApi.fetch.mockResolvedValueOnce({
    result: proposal("Awarded", { isFinal: true }),
  });
  await act(async () => vi.advanceTimersByTimeAsync(6000));
  await act(async () => vi.advanceTimersByTimeAsync(12000));
  expect(backendApi.fetch).toHaveBeenCalledTimes(1);
});

it("preserves the standard treasury stop-on-approval rule", async () => {
  render(treasuryPallets.standard, proposal("Approved"));
  await vi.advanceTimersByTimeAsync(12000);
  expect(backendApi.fetch).not.toHaveBeenCalled();
});

it("keeps both timeline entries for an OpenGov award and resolves its track title", () => {
  const post = proposal("Approved", {
    gov2Referendum: 0,
    isByGov2: true,
    track: { name: "small_tipper" },
    timeline: [{ indexer: { blockTime: 10 }, method: "SpendApproved" }],
  });
  render(treasuryPallets.standard, { ...post, title: "" });
  const tabs = container.querySelector("section");
  expect(tabs.textContent).toBe("#0 [Small Tipper] Referendum #0");
  expect(JSON.parse(tabs.dataset.timeline).map((item) => item.status)).toEqual([
    { value: "Referenda #0", link: "/referenda/0" },
    { value: "Approved" },
  ]);
});
