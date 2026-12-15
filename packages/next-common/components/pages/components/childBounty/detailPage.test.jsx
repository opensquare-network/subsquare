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
import { usePageProps } from "next-common/context/page";
import useBreadcrumbs from "next-common/components/layout/DetailLayout/useBreadcrumbs";
import CheckUnFinalizedBase from "next-common/components/checkUnFinalizedBase";
import ChildBountyDetailPage from "./detailPage";

vi.mock("next-common/context/page", () => ({
  usePageProperties: () => ({}),
  usePageProps: vi.fn(),
  useDetailType: () => undefined,
}));
vi.mock("next-common/services/nextApi", () => ({
  backendApi: { fetch: vi.fn() },
}));
vi.mock("next-common/utils/viewfuncs", () => ({ toApiType: vi.fn() }));
vi.mock("react-redux", () => ({ useSelector: () => 6000 }));
vi.mock("next-common/store/reducers/chainSlice", () => ({
  blockTimeSelector: vi.fn(),
}));
vi.mock("next-common/components/layout/DetailLayout", () => ({
  default: function Layout({ children, hasSidebar }) {
    return (
      <main
        data-sidebar={hasSidebar}
        data-breadcrumbs={JSON.stringify(useBreadcrumbs())}
      >
        {children}
      </main>
    );
  },
}));
vi.mock("next-common/components/detail/common/contentWithComment", () => ({
  default: ({ children }) => children,
}));
vi.mock("next-common/components/checkUnFinalizedBase", () => ({
  default: vi.fn(() => null),
}));

function Detail() {
  const post = usePost();
  const { capabilities } = usePostResource();
  const { detailType } = useCommentBehavior();
  const title = usePostTitle();
  return (
    <section
      data-type={detailType}
      data-share={capabilities.getShareText(post)}
    >
      {title}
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
  usePageProps.mockReturnValue({ id: "0_0_42" });
});
afterEach(() => {
  act(() => root.unmount());
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});
function bounty(state, data = {}) {
  return {
    _id: "post",
    title: "Grant",
    parentBountyId: 0,
    index: 0,
    indexer: { blockHeight: 42 },
    onchainData: { state: { state }, ...data },
  };
}
function render(pallet, detail) {
  act(() =>
    root.render(
      <ChildBountyDetailPage
        pallet={pallet}
        detail={detail}
        ActionsProvider="article"
      >
        <Detail />
      </ChildBountyDetailPage>,
    ),
  );
  return container.querySelector("main");
}

describe.each([
  [
    "childBounties",
    "ChildBounties",
    "treasury/child-bounties",
    "/treasury/bounties",
    "[polkadot] Child bounty #0:Grant",
  ],
  [
    "multiAssetBounties",
    "MultiAssetBounties",
    "treasury/multi-asset-child-bounties",
    "/treasury/multi-asset-bounties",
    "[polkadot] Grant",
  ],
])("%s detail", (pallet, storage, path, parentPath, share) => {
  it("provides the comment type, share text and both zero indices", () => {
    const main = render(pallet, bounty("Active"));
    const detail = main.querySelector("article section");
    expect(detail.dataset).toMatchObject({ type: path, share });
    expect(detail.textContent).toBe("Grant");
    const breadcrumbs = JSON.parse(main.dataset.breadcrumbs);
    expect(breadcrumbs[2]).toEqual({ content: "#0", path: `${parentPath}/0` });
    expect(breadcrumbs[3].path).toBe(`/${path}`);
    expect(breadcrumbs[4].content).toBe("#0");
  });

  it("checks the right storage keys for a pending composite route", async () => {
    const main = render(pallet, null);
    expect(main.querySelector("article")).toBeNull();
    expect(JSON.parse(main.dataset.breadcrumbs)[2].path).toBe(
      `${parentPath}/0`,
    );
    const { onChainDataFetcher, serverPostFetcher } =
      CheckUnFinalizedBase.mock.calls[0][0];
    const getValue = vi.fn();
    const api = { query: { [storage]: { ChildBounties: { getValue } } } };
    const checkPallet = vi
      .fn()
      .mockReturnValueOnce(false)
      .mockReturnValueOnce(true);
    await onChainDataFetcher(api, checkPallet);
    expect(getValue).not.toHaveBeenCalled();
    await onChainDataFetcher(api, checkPallet);
    expect(checkPallet).toHaveBeenCalledWith(storage, "ChildBounties");
    expect(getValue).toHaveBeenCalledWith(0, 0);
    await serverPostFetcher();
    expect(backendApi.fetch).toHaveBeenCalledWith(`${path}/0_0_42`);
  });

  it.each(["7", "6a13cc0ae9cd953a2f860266"])(
    "skips on-chain lookups without a parent for %s",
    async (id) => {
      usePageProps.mockReturnValue({ id });
      render(pallet, null);
      const { onChainDataFetcher } = CheckUnFinalizedBase.mock.calls[0][0];
      const checkPallet = vi.fn(() => true);
      await onChainDataFetcher({}, checkPallet);
      expect(checkPallet).not.toHaveBeenCalled();
    },
  );

  it("polls by the creation height and stops as soon as the scanner marks it final", async () => {
    render(pallet, bounty("Active"));
    backendApi.fetch.mockResolvedValueOnce({
      result: bounty("Archived", { isFinal: true }),
    });
    await act(async () => vi.advanceTimersByTimeAsync(6000));
    expect(backendApi.fetch.mock.calls[0][0]).toBe(`${path}/0_0_42`);
    await vi.advanceTimersByTimeAsync(12000);
    expect(backendApi.fetch).toHaveBeenCalledTimes(1);
  });
});

it.each(["Claimed", "Rejected", "Removed", "Canceled"])(
  "stops polling standard child bounties in %s",
  async (state) => {
    render("childBounties", bounty(state));
    await vi.advanceTimersByTimeAsync(12000);
    expect(backendApi.fetch).not.toHaveBeenCalled();
  },
);

it.each(["Paid", "Canceled", "Awarded"])(
  "waits for confirmation of a multi-asset %s payment",
  async (state) => {
    render(
      "multiAssetBounties",
      bounty(state, { isFinal: false, lastPaymentStatus: "attempted" }),
    );
    backendApi.fetch
      .mockResolvedValueOnce({
        result: bounty(state, { isFinal: false, lastPaymentStatus: "failed" }),
      })
      .mockResolvedValueOnce({
        result: bounty(state, {
          isFinal: true,
          lastPaymentStatus: "succeeded",
        }),
      });
    await act(async () => vi.advanceTimersByTimeAsync(6000));
    await act(async () => vi.advanceTimersByTimeAsync(6000));
    await vi.advanceTimersByTimeAsync(12000);
    expect(backendApi.fetch).toHaveBeenCalledTimes(2);
  },
);

it.each([
  ["childBounties", "Active", {}, false],
  ["childBounties", "PendingPayout", {}, true],
  ["childBounties", "Claimed", {}, true],
  ["multiAssetBounties", "Active", { curator: "Alice" }, true],
  ["multiAssetBounties", "Paid", { beneficiary: "Bob" }, true],
  ["multiAssetBounties", "Created", {}, false],
])("resolves %s sidebar for %s", (pallet, state, data, visible) => {
  expect(render(pallet, bounty(state, data)).dataset.sidebar).toBe(
    String(visible),
  );
});
