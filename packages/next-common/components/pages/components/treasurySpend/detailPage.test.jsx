// @vitest-environment jsdom
import { SpendTag } from "next-common/components/tags/state/treasury";
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { backendApi } from "next-common/services/nextApi";
import PapiContext from "next-common/context/papi";
import useSubTreasurySpend from "next-common/hooks/treasury/spend/useSubTreasurySpend";
import {
  usePost,
  usePostResource,
  usePostTitle,
} from "next-common/context/post";
import { useCommentBehavior } from "next-common/context/post/commentBehavior";
import useBreadcrumbs from "next-common/components/layout/DetailLayout/useBreadcrumbs";
import CheckUnFinalizedBase from "next-common/components/checkUnFinalizedBase";
import Tabs from "next-common/components/tabs";
import TreasurySpendDetailPage from "./detailPage";
import treasuryPallets from "next-common/utils/treasury/pallets";

vi.mock("next-common/components/tooltip", () => ({
  default: ({ children }) => children,
}));

vi.mock("next-common/context/page", () => ({
  usePageProperties: () => ({}),
  usePageProps: () => ({ id: "0" }),
}));
vi.mock("next-common/services/nextApi", () => ({
  backendApi: { fetch: vi.fn() },
}));
vi.mock("react-redux", () => ({ useSelector: (selector) => selector() }));
vi.mock("next-common/store/reducers/chainSlice", () => ({
  blockTimeSelector: () => 6000,
}));
vi.mock("next-common/store/reducers/userSlice", () => ({
  isEditingPostSelector: () => false,
}));
vi.mock("next-common/components/layout/DetailLayout", () => ({
  default: function Layout({ children, hasSidebar }) {
    const breadcrumbs = useBreadcrumbs();
    return (
      <main
        data-sidebar={hasSidebar}
        data-path={breadcrumbs[1].path}
        data-index={breadcrumbs[2].content}
      >
        {children}
      </main>
    );
  },
}));
vi.mock("next-common/components/detail/maybeSimaContent", () => ({
  default: ({ children }) => children,
}));
vi.mock("next-common/components/detail/common/contentWithComment", () => ({
  default: ({ children }) => children,
}));
vi.mock("next-common/store/reducers/nodeSlice", () => ({
  currentNodeSelector: () => "wss://node",
}));
vi.mock("next-common/services/chain/papi", () => ({
  getPapi: vi.fn(() => ({ api: {}, client: { destroy: vi.fn() } })),
  getPapiPallets: vi.fn(async () => []),
}));
vi.mock("next-common/components/checkUnFinalizedBase", () => ({
  default: vi.fn(() => null),
}));
vi.mock("next-common/components/detail/common/detailBase", () => ({
  default: ({ head, title }) => (
    <>
      {head}
      {title}
    </>
  ),
}));
vi.mock("next-common/components/detail/common/Title", () => ({
  default: function Title() {
    const post = usePost();
    const { capabilities } = usePostResource();
    const { mode } = useCommentBehavior();
    const title = usePostTitle();
    return (
      <h1 data-comment-mode={mode} data-share={capabilities.getShareText(post)}>
        {title}
      </h1>
    );
  },
}));
vi.mock("next-common/components/detail/treasury/spend/headerMeta", () => ({
  default: () => null,
}));
vi.mock("next-common/components/maybeSimaDiscussionArticleContent", () => ({
  default: () => null,
}));
vi.mock("next-common/components/detail/treasury/spend/validCountdown", () => ({
  default: () => "valid countdown",
}));
vi.mock("next-common/components/detail/treasury/spend/expireCountDown", () => ({
  default: () => "expiry countdown",
}));
vi.mock(
  "next-common/components/detail/treasury/spend/treasurySpendByDemocracyNavigation",
  () => ({
    TreasurySpendByDemocracyProposalNavigation: () => "Democracy proposal",
    TreasurySpendByDemocracyExternalNavigation: () => "Democracy external",
  }),
);
vi.mock("next-common/components/detail/navigation/navigators", () => ({
  NavigationWrapper: "nav",
}));
vi.mock(
  "next-common/components/detail/navigation/common/referendaReferendumLink",
  () => ({
    default: ({ referendumIndex }) => (
      <a href={`/referenda/${referendumIndex}`} />
    ),
  }),
);
vi.mock("next-common/components/detail/referenda/whitelistNavigation", () => ({
  FellowshipReferendumLink: ({ referendumIndex }) => (
    <a href={`/fellowship/referenda/${referendumIndex}`} />
  ),
}));
vi.mock("next-common/assets/imgs/icons/arrow-triangle-right.svg", () => ({
  default: () => null,
}));
vi.mock("next-common/components/layout/sidebar/rightBarWrapper", () => ({
  RightBarWrapper: "aside",
}));
vi.mock("next-common/components/detail/treasury/spend/payout/meta", () => ({
  default: () => null,
}));
vi.mock("next-common/components/detail/treasury/spend/payout/paidInfo", () => ({
  default: () => null,
}));
vi.mock("next-common/components/detail/treasury/spend/payout/pay", () => ({
  default: function Pay() {
    useSubTreasurySpend(usePost().index);
    return <button>Payout</button>;
  },
}));
vi.mock("next/router", () => ({ useRouter: () => ({ query: { id: "0" } }) }));
vi.mock("next-common/components/tabs", () => ({ default: vi.fn(() => null) }));
vi.mock("next-common/lib/dynamic/clientOnly", () => ({
  default: () => () => null,
}));
vi.mock("next-common/hooks/useTabSwitch", () => ({
  useTimelineTabSwitch: () => ({ isCompact: false }),
}));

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

function spend(state, data = {}) {
  return {
    _id: "post",
    index: 0,
    title: "Grant",
    onchainData: {
      index: 0,
      state: { state },
      gov2Referendum: 0,
      fellowshipReferendum: 0,
      ...data,
    },
  };
}

function render(pallet, detail) {
  act(() =>
    root.render(<TreasurySpendDetailPage pallet={pallet} detail={detail} />),
  );
}

describe.each([
  [treasuryPallets.standard, "Treasury", "treasury/spends", "/referenda/0"],
  [
    treasuryPallets.fellowship,
    "FellowshipTreasury",
    "fellowship/treasury/spends",
    "/fellowship/referenda/0",
  ],
])("%s spend detail", (pallet, storage, path, link) => {
  it("subscribes to the global client's spend storage and releases it on navigation", () => {
    const unsubscribe = vi.fn();
    const watchValue = vi.fn(() => ({ subscribe: () => ({ unsubscribe }) }));
    const value = {
      api: { query: { [storage]: { Spends: { watchValue } } } },
      pallets: [{ name: storage, storage: { items: [{ name: "Spends" }] } }],
    };
    act(() =>
      root.render(
        <PapiContext.Provider value={value}>
          <TreasurySpendDetailPage pallet={pallet} detail={spend("Approved")} />
        </PapiContext.Provider>,
      ),
    );
    expect(watchValue).toHaveBeenCalledWith(0, { at: "best" });
    render(pallet, null);
    expect(unsubscribe).toHaveBeenCalledOnce();
  });

  it("uses the correct breadcrumbs, comments, navigation and share text for spend zero", () => {
    render(pallet, spend("Approved"));
    expect(container.querySelector("main").dataset).toMatchObject({
      sidebar: "true",
      path: `/${path}`,
      index: "#0",
    });
    expect(container.querySelector("h1").dataset).toMatchObject({
      commentMode: "discussion",
      share: "[polkadot] Grant",
    });
    expect(container.querySelector("nav a").getAttribute("href")).toBe(link);
    expect(container.textContent.includes("Democracy")).toBe(
      pallet === treasuryPallets.standard,
    );
  });

  it("uses the spend tag for every timeline entry and preserves payment ID zero", () => {
    render(
      pallet,
      spend("Paid", {
        timeline: [
          { name: "AssetSpendApproved" },
          { method: "Paid", args: { paymentId: 0 } },
          { name: "Processed" },
        ],
      }),
    );
    const { tabs, activeTabValue } = Tabs.mock.calls[0][0];
    expect(activeTabValue).toBe("metadata");
    expect(tabs[0].content.props.spend.index).toBe(0);
    const { data: timeline, indent } = tabs[1].content.props.children[1].props;
    expect(indent).toBe(false);
    expect(timeline.map((row) => row.status)).toEqual(
      ["Approved", "Paid", "Processed"].map((value) => ({
        Tag: SpendTag,
        value,
      })),
    );
    expect(timeline[1].data).toEqual({ "Payment Id": 0 });
  });

  it("polls the correct API until a paid update, then removes the payout and countdowns", async () => {
    render(pallet, spend("Approved"));
    expect(container.textContent).toContain("Payout");
    expect(container.textContent).toContain("valid countdown");
    backendApi.fetch.mockResolvedValueOnce({
      result: spend("Paid", { isFinal: false }),
    });
    await act(async () => vi.advanceTimersByTimeAsync(6000));
    expect(backendApi.fetch.mock.calls[0][0]).toBe(`${path}/0`);
    expect(container.querySelector("button")).toBeNull();
    expect(container.textContent).not.toContain("countdown");
    await vi.advanceTimersByTimeAsync(12000);
    expect(backendApi.fetch).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["Voided", false],
    ["Processed", false],
    ["Approved", true],
  ])(
    "hides actions and skips polling for %s (isFinal %s)",
    async (state, isFinal) => {
      render(pallet, spend(state, { isFinal }));
      await vi.advanceTimersByTimeAsync(12000);
      expect(container.textContent).not.toContain("countdown");
      expect(container.querySelector("button")).toBeNull();
      expect(backendApi.fetch).not.toHaveBeenCalled();
    },
  );

  it("checks pending spends using the correct pallet and API", async () => {
    render(pallet, null);
    expect(container.querySelector("main").dataset.index).toBe("#0");
    const { onChainDataFetcher, serverPostUrl, missingRetries } =
      CheckUnFinalizedBase.mock.calls[0][0];
    const getValue = vi.fn();
    const api = { query: { [storage]: { Spends: { getValue } } } };
    const checkPallet = vi
      .fn()
      .mockReturnValueOnce(false)
      .mockReturnValueOnce(true);
    const signal = new AbortController().signal;
    await onChainDataFetcher(api, checkPallet, signal);
    expect(getValue).not.toHaveBeenCalled();
    await onChainDataFetcher(api, checkPallet, signal);
    expect(checkPallet).toHaveBeenCalledWith(storage, "Spends");
    expect(getValue).toHaveBeenCalledWith(0, { at: "best", signal });
    expect(missingRetries).toBe(2);
    expect(serverPostUrl).toBe(`${path}/0`);
  });

  it("handles malformed titles and absent referendum links", () => {
    render(pallet, {
      ...spend("Approved", {
        gov2Referendum: null,
        fellowshipReferendum: null,
      }),
      title: ["legacy"],
    });
    expect(container.querySelector("h1").textContent).toBe("--");
    expect(container.querySelector("nav")).toBeNull();
  });
});
