// @vitest-environment jsdom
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
import {
  useCurator,
  useCuratorParams,
} from "next-common/context/treasury/bounties";
import useBreadcrumbs from "next-common/components/layout/DetailLayout/useBreadcrumbs";
import CheckUnFinalizedBase from "next-common/components/checkUnFinalizedBase";
import BountyDetailPage from "./detailPage";
import PapiContext, { useContextPapiApi } from "next-common/context/papi";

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
  default: ({ children, hasSidebar }) => (
    <main data-sidebar={hasSidebar}>{children}</main>
  ),
}));
vi.mock("next-common/components/detail/common/contentWithComment", () => ({
  default: ({ children }) => children,
}));
vi.mock("next-common/store/reducers/nodeSlice", () => ({
  currentNodeSelector: vi.fn(),
}));
vi.mock("next-common/services/chain/papi", () => ({
  getPapi: vi.fn(() => ({ api: {}, client: { destroy: vi.fn() } })),
  getPapiPallets: vi.fn(async () => []),
}));
vi.mock("next-common/hooks/treasury/bounty/useCuratorMultisigAddress", () => ({
  useCuratorMultisigAddress: (address) => ({ address }),
}));
vi.mock("next-common/components/checkUnFinalizedBase", () => ({
  default: vi.fn(() => null),
}));

function Detail() {
  const api = useContextPapiApi();
  const post = usePost();
  const { capabilities } = usePostResource();
  const { mode } = useCommentBehavior();
  const breadcrumbs = useBreadcrumbs();
  const curator = useCurator();
  const params = useCuratorParams();
  const title = usePostTitle();
  return (
    <section
      data-node={api?.name}
      data-comment-mode={mode}
      data-share={capabilities.getShareText(post)}
      data-path={breadcrumbs[1].path}
      data-label={breadcrumbs[1].content}
      data-curator={curator}
      data-multisig={params.address}
    >
      {breadcrumbs[2].content} {title}
    </section>
  );
}

let container, root;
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

function bounty(state, data = {}) {
  return {
    _id: "post-id",
    bountyIndex: 0,
    title: "Rewards",
    onchainData: {
      state: { state },
      meta: { status: { active: { curator: "standard" } } },
      curator: "multi",
      ...data,
    },
  };
}

function render(pallet, detail, api = null) {
  act(() =>
    root.render(
      <PapiContext.Provider value={{ api }}>
        <BountyDetailPage
          pallet={pallet}
          detail={detail}
          ActionsProvider="article"
        >
          <Detail />
        </BountyDetailPage>
      </PapiContext.Provider>,
    ),
  );
}

describe.each([
  [
    "bounties",
    "Bounties",
    "treasury/bounties",
    "standard",
    "[polkadot] Bounty #0:Rewards",
    "Claimed",
  ],
  [
    "multiAssetBounties",
    "MultiAssetBounties",
    "treasury/multi-asset-bounties",
    "multi",
    "[polkadot] Rewards",
    "Paid",
  ],
])("%s detail", (pallet, storage, path, curator, share, finalState) => {
  it("passes the selected global API through to the bounty content", () => {
    const detail = bounty("Active");
    for (const name of ["A", "B"]) {
      render(pallet, detail, { name });
      expect(container.querySelector("section").dataset.node).toBe(name);
    }
  });

  it("provides the correct curator, comments, breadcrumbs and share text for index zero", () => {
    render(pallet, bounty("Active"));
    const section = container.querySelector(
      "main[data-sidebar=true] article section",
    );
    expect(section.dataset).toMatchObject({
      commentMode: "discussion",
      share,
      path: `/${path}`,
      label: pallet === "bounties" ? "Bounties" : "Multi-Asset Bounties",
      curator,
      multisig: curator,
    });
    expect(section.textContent).toBe("#0 Rewards");
  });

  it("stops after receiving a terminal state from the correct endpoint", async () => {
    render(pallet, bounty("Active"));
    backendApi.fetch.mockResolvedValueOnce({ result: bounty(finalState) });
    await act(async () => vi.advanceTimersByTimeAsync(6000));
    expect(backendApi.fetch.mock.calls[0][0]).toBe(`${path}/0`);
    await vi.advanceTimersByTimeAsync(12000);
    expect(backendApi.fetch).toHaveBeenCalledTimes(1);
  });

  it("honors isFinal even when the state is unfamiliar", async () => {
    render(pallet, bounty("Archived", { isFinal: true }));
    await vi.advanceTimersByTimeAsync(12000);
    expect(backendApi.fetch).not.toHaveBeenCalled();
  });

  it("handles missing curators and malformed titles", () => {
    render(pallet, {
      ...bounty("Funded", { meta: null, curator: null }),
      title: ["legacy"],
    });
    const section = container.querySelector("section");
    expect(section.dataset.curator).toBeUndefined();
    expect(section.textContent).toBe("#0 --");
    expect(section.dataset.share).not.toContain("legacy");
  });

  it("checks pending bounties using the corresponding chain storage and API", async () => {
    render(pallet, null);
    expect(container.querySelector("article")).toBeNull();
    const { onChainDataFetcher, serverPostUrl, missingRetries } =
      CheckUnFinalizedBase.mock.calls[0][0];
    const getValue = vi.fn();
    const api = { query: { [storage]: { Bounties: { getValue } } } };
    const checkPallet = vi
      .fn()
      .mockReturnValueOnce(false)
      .mockReturnValueOnce(true);
    const signal = new AbortController().signal;
    await onChainDataFetcher(api, checkPallet, signal);
    expect(getValue).not.toHaveBeenCalled();
    await onChainDataFetcher(api, checkPallet, signal);
    expect(checkPallet).toHaveBeenCalledWith(storage, "Bounties");
    expect(getValue).toHaveBeenCalledWith(9, { at: "best", signal });
    expect(missingRetries).toBe(2);
    expect(serverPostUrl).toBe(`${path}/9`);
  });
});

it.each([
  "Claimed",
  "Canceled",
  "Rejected",
  "Removed",
  "BountyRejected",
  "BountyCanceled",
  "BountyClaimed",
])("stops polling standard bounties in %s", async (state) => {
  render("bounties", bounty(state));
  await vi.advanceTimersByTimeAsync(12000);
  expect(backendApi.fetch).not.toHaveBeenCalled();
});

it.each(["Awarded", "Canceled"])(
  "keeps polling %s multi-asset bounties until the payment settles",
  async (state) => {
    render("multiAssetBounties", bounty(state, { isFinal: false }));
    backendApi.fetch
      .mockResolvedValueOnce({
        result: bounty(state, { lastPaymentStatus: "failed", isFinal: false }),
      })
      .mockResolvedValueOnce({
        result: bounty(state === "Awarded" ? "Paid" : state, { isFinal: true }),
      });
    await act(async () => vi.advanceTimersByTimeAsync(6000));
    await act(async () => vi.advanceTimersByTimeAsync(6000));
    await vi.advanceTimersByTimeAsync(12000);
    expect(backendApi.fetch).toHaveBeenCalledTimes(2);
  },
);
