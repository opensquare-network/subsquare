// @vitest-environment jsdom
import {
  DemocracyExternalTag,
  DemocracyProposalTag,
} from "next-common/components/tags/state/democracy";
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { backendApi } from "next-common/services/nextApi";
import { usePageProps } from "next-common/context/page";
import {
  usePost,
  usePostResource,
  usePostTitle,
} from "next-common/context/post";
import { useCommentBehavior } from "next-common/context/post/commentBehavior";
import useBreadcrumbs from "next-common/components/layout/DetailLayout/useBreadcrumbs";
import CheckUnFinalizedBase from "next-common/components/checkUnFinalizedBase";
import {
  publicProposalConfig,
  externalProposalConfig,
} from "next-common/utils/democracy/proposal/detailConfig";
import Tabs from "next-common/components/tabs";
import { useRouter } from "next/router";
import useDepositOf from "next-common/utils/hooks/useDepositOf";
import DemocracyProposalDetailPage from "./detailPage";
import PublicProposalPage from "../../../../../next/pages/democracy/proposals/[id]";
import ExternalProposalPage from "../../../../../next/pages/democracy/externals/[id]";
import PublicProposalPending from "next-common/components/democracy/publicProposal/checkUnFinalized";
import ExternalProposalPending from "../external/checkUnFinalized";

vi.mock("next-common/services/serverSide/postDetail", () => ({
  getPostDetailServerSideProps: vi.fn(),
}));
vi.mock("next-common/components/detail/navigation/democracyProposal", () => ({
  default: () => <nav>Links</nav>,
}));
vi.mock("next-common/components/detail/navigation/external", () => ({
  default: () => <nav>Links</nav>,
}));
vi.mock("next-common/components/tags/state/democracy", () => ({
  DemocracyProposalTag: ({ state }) => <output>{state}</output>,
  DemocracyExternalTag: ({ state }) => <output>{state}</output>,
}));
vi.mock("next-common/context/page", () => ({
  usePageProps: vi.fn(),
  usePageProperties: () => ({}),
}));
vi.mock("next-common/services/nextApi", () => ({
  backendApi: { fetch: vi.fn() },
}));
vi.mock("react-redux", () => ({ useSelector: () => 6000 }));
vi.mock("next-common/store/reducers/chainSlice", () => ({
  blockTimeSelector: vi.fn(),
}));
vi.mock("next-common/components/layout/DetailLayout", () => ({
  default: function Layout({ children, hasSidebar }) {
    const crumbs = useBreadcrumbs();
    return (
      <main
        data-sidebar={hasSidebar}
        data-list={crumbs[1].path}
        data-index={crumbs[2].content}
      >
        {children}
      </main>
    );
  },
}));
vi.mock("next-common/components/checkUnFinalizedBase", () => ({
  default: vi.fn(() => null),
}));
vi.mock("next-common/components/detail/maybeSimaContent", () => ({
  default: "article",
}));
vi.mock("next-common/components/detail/common/contentWithComment", () => ({
  default: "section",
}));
vi.mock("next-common/components/detail/common/detailBase", () => ({
  default: ({ head, title, meta }) => (
    <>
      {head}
      {title}
      {meta}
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
      <h1 data-share={capabilities.getShareText(post)} data-comment-mode={mode}>
        {title}
      </h1>
    );
  },
}));
vi.mock("next-common/components/detail/container/Meta", () => ({
  default: ({ state }) => state ?? null,
}));
vi.mock("next-common/components/maybeSimaDiscussionArticleContent", () => ({
  default: () => null,
}));
vi.mock("next-common/context/migration/conditionalApi", () => ({
  MigrationConditionalApiProvider: ({
    indexer,
    requireHistorical,
    children,
  }) => (
    <aside
      data-historical={requireHistorical}
      data-block={indexer?.blockHeight}
    >
      {children}
    </aside>
  ),
}));
vi.mock("next-common/utils/hooks/useDepositOf", () => ({ default: vi.fn() }));
vi.mock("next-common/components/publicProposal/second/useMaxDeposits", () => ({
  default: () => 10,
}));
vi.mock("next-common/components/loading", () => ({ default: () => null }));
vi.mock("next-common/components/tooltip", () => ({
  default: ({ children }) => children,
}));
vi.mock("next-common/components/styled/containers/titleContainer", () => ({
  TitleContainer: "div",
}));
vi.mock("next-common/components/styled/subLink", () => ({ default: "span" }));
vi.mock("next-common/context/chain", () => ({
  useChainSettings: () => ({ decimals: 10, symbol: "DOT" }),
}));
vi.mock("next-common/components/layout/sidebar/rightBarWrapper", () => ({
  RightBarWrapper: "div",
}));
vi.mock("next-common/components/styled/containers/secondaryCard", () => ({
  SecondaryCardDetail: "div",
}));
vi.mock("next-common/components/user/addressUser", () => ({
  default: ({ add }) => add,
}));
vi.mock("next-common/lib/dynamic/popup", () => ({ default: () => () => null }));
vi.mock("next-common/lib/button/primary", () => ({ default: "button" }));
vi.mock("next-common/context/democracy/referenda/call", () => ({
  default: ({ children }) => children,
}));
vi.mock("next-common/components/values/symbolBalance", () => ({
  default: () => null,
}));
vi.mock("next-common/lib/dynamic/clientOnly", () => ({
  default: () => () => null,
}));
vi.mock("next-common/hooks/useTabSwitch", () => ({
  useTimelineTabSwitch: () => ({ isCompact: false }),
}));
vi.mock("next/router", () => ({ useRouter: vi.fn() }));
vi.mock("next-common/components/tabs", () => ({ default: vi.fn(() => null) }));

const hash = `0x${"ab".repeat(32)}`;
const objectId = "6abda716122a21953955714f";
const publicPost = {
  _id: objectId,
  proposalIndex: 0,
  title: "Grant",
  onchainData: { proposalIndex: 0, state: { state: "Proposed" } },
};
const externalPost = {
  _id: objectId,
  externalProposalHash: hash,
  indexer: { blockHeight: 0 },
  title: "Grant",
  onchainData: { proposalHash: hash, state: { state: "Proposed" } },
};
let container, root;
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.useFakeTimers();
  container = document.createElement("div");
  root = createRoot(container);
  backendApi.fetch.mockResolvedValue({});
  usePageProps.mockReturnValue({ id: "0" });
  useRouter.mockReturnValue({ query: { id: "0" }, replace: vi.fn() });
  useDepositOf.mockReturnValue({
    seconds: ["Alice"],
    depositRequired: 10,
    loading: false,
  });
});
afterEach(() => {
  act(() => root.unmount());
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});
function render(config, detail) {
  const Page =
    config === publicProposalConfig ? PublicProposalPage : ExternalProposalPage;
  act(() => root.render(<Page detail={detail} />));
  return container.querySelector("main");
}

it.each([
  { name: "public", Page: PublicProposalPage, Pending: PublicProposalPending },
  {
    name: "external",
    Page: ExternalProposalPage,
    Pending: ExternalProposalPending,
  },
])("passes the $name pending check from the route", ({ Page, Pending }) => {
  expect(Page({ detail: null }).props.Pending).toBe(Pending);
});

it.each([publicProposalConfig, externalProposalConfig])(
  "uses the supplied pending view for missing $listLabel and resets it on ID change",
  (config) => {
    const unmount = vi.fn();
    function Pending({ id }) {
      React.useEffect(() => unmount, []);
      return <output>{id}</output>;
    }
    function show(id) {
      usePageProps.mockReturnValue({ id });
      act(() =>
        root.render(
          <DemocracyProposalDetailPage
            config={config}
            detail={null}
            Pending={Pending}
          />,
        ),
      );
      expect(container.querySelector("output")?.textContent).toBe(id);
    }
    show("0");
    show(objectId);
    expect(unmount).toHaveBeenCalledOnce();
    expect(CheckUnFinalizedBase).not.toHaveBeenCalled();
    expect(useDepositOf).not.toHaveBeenCalled();
  },
);

it.each([
  [
    publicProposalConfig,
    publicPost,
    "democracy/proposals",
    "#0",
    "[polkadot] Public proposal #0:Grant",
  ],
  [
    externalProposalConfig,
    externalPost,
    "democracy/externals",
    "#0xabab",
    "[polkadot] External proposal:Grant",
  ],
])(
  "provides the right links, share text and comments for $listLabel",
  (config, post, path, index, share) => {
    const main = render(config, post);
    expect(CheckUnFinalizedBase).not.toHaveBeenCalled();
    expect(main.dataset).toMatchObject({
      list: `/${path}`,
      index,
      sidebar: String(config === publicProposalConfig),
    });
    expect(main.querySelector("article section h1").dataset).toMatchObject({
      commentMode: "discussion",
      share,
    });
    expect(main.querySelector("nav").textContent).toBe("Links");
  },
);

it("switches Second to the block before tabling and stops polling even if canceled later", async () => {
  const main = render(publicProposalConfig, publicPost);
  expect(main.querySelector("button").textContent).toBe("Second");
  backendApi.fetch.mockResolvedValueOnce({
    result: {
      ...publicPost,
      referendumIndex: 0,
      onchainData: {
        state: { state: "Canceled", indexer: { blockHeight: 30 } },
        timeline: [
          {
            method: "Tabled",
            indexer: { blockHeight: 20, blockTime: 120000 },
            args: { referendumIndex: 0 },
          },
          {
            method: "Canceled",
            indexer: { blockHeight: 30, blockTime: 180000 },
          },
        ],
      },
    },
  });
  await act(async () => vi.advanceTimersByTimeAsync(6000));
  expect(backendApi.fetch.mock.calls[0][0]).toBe("democracy/proposals/0");
  expect(main.querySelector("aside").dataset).toMatchObject({
    historical: "true",
    block: "19",
  });
  expect(main.querySelector("output").textContent).toBe("Canceled");
  expect(main.querySelector("button")).toBeNull();
  await vi.advanceTimersByTimeAsync(12000);
  expect(backendApi.fetch).toHaveBeenCalledOnce();
});

it.each(["Tabled", "Canceled", "FastTracked", "Cleared", "Removed"])(
  "keeps %s proposals historical without a usable block",
  async (state) => {
    useDepositOf.mockReturnValue({ unavailable: true, loading: false });
    const main = render(publicProposalConfig, {
      ...publicPost,
      onchainData: { state: { state } },
    });
    expect(main.querySelector("aside").dataset.historical).toBe("true");
    expect(main.textContent).toContain("Deposit data is unavailable");
    expect(main.querySelector("button")).toBeNull();
    await vi.advanceTimersByTimeAsync(12000);
    expect(backendApi.fetch).not.toHaveBeenCalled();
  },
);

it("keeps the external creation height when polling a reused hash and stops on veto", async () => {
  const main = render(externalProposalConfig, externalPost);
  expect(main.querySelector("aside")).toBeNull();
  backendApi.fetch.mockResolvedValueOnce({
    result: { ...externalPost, onchainData: { state: { state: "Vetoed" } } },
  });
  await act(async () => vi.advanceTimersByTimeAsync(6000));
  expect(backendApi.fetch.mock.calls[0][0]).toBe(
    `democracy/externals/0_${hash}`,
  );
  expect(main.querySelector("output").textContent).toBe("Vetoed");
  await vi.advanceTimersByTimeAsync(12000);
  expect(backendApi.fetch).toHaveBeenCalledOnce();
});

it.each([publicProposalConfig, externalProposalConfig])(
  "honors isFinal for $listLabel and handles malformed titles",
  async (config) => {
    const main = render(config, {
      ...publicPost,
      externalProposalHash: hash,
      title: ["legacy"],
      onchainData: { isFinal: true },
    });
    expect(main.querySelector("h1").textContent).toBe("--");
    await vi.advanceTimersByTimeAsync(12000);
    expect(backendApi.fetch).not.toHaveBeenCalled();
  },
);

it("checks unindexed public proposal zero with PublicProps", async () => {
  render(publicProposalConfig, null);
  const { onChainDataFetcher, serverPostUrl, missingRetries } =
    CheckUnFinalizedBase.mock.calls[0][0];
  const getValue = vi.fn().mockResolvedValue([
    [1, hash],
    [0, hash],
  ]);
  const signal = new AbortController().signal;
  expect(
    await onChainDataFetcher(
      { query: { Democracy: { PublicProps: { getValue } } } },
      () => true,
      signal,
    ),
  ).toEqual([0, hash]);
  expect(getValue).toHaveBeenCalledWith({ at: "best", signal });
  expect(missingRetries).toBe(2);
  expect(serverPostUrl).toBe("democracy/proposals/0");
});

it.each([hash, `123_${hash}`])(
  "checks only the hash on chain but keeps the full external ID %s",
  async (id) => {
    usePageProps.mockReturnValue({ id });
    render(externalProposalConfig, null);
    const { onChainDataFetcher, serverPostUrl, missingRetries } =
      CheckUnFinalizedBase.mock.calls[0][0];
    const record = [{ value: { hash } }, "SimpleMajority"];
    const getValue = vi
      .fn()
      .mockResolvedValueOnce(record)
      .mockResolvedValueOnce(["0x1234"]);
    const api = { query: { Democracy: { NextExternal: { getValue } } } };
    const signal = new AbortController().signal;
    expect(await onChainDataFetcher(api, () => true, signal)).toEqual(record);
    expect(await onChainDataFetcher(api, () => true, signal)).toBeUndefined();
    expect(getValue).toHaveBeenCalledWith({ at: "best", signal });
    expect(missingRetries).toBe(2);
    expect(serverPostUrl).toBe(`democracy/externals/${id}`);
  },
);

it.each([publicProposalConfig, externalProposalConfig])(
  "never passes a pending $listLabel ObjectId to chain storage",
  async (config) => {
    usePageProps.mockReturnValue({ id: objectId });
    render(config, null);
    const { canCheck, onChainDataFetcher } =
      CheckUnFinalizedBase.mock.calls[0][0];
    expect(canCheck).toBe(false);
    const checkPallet = vi.fn(() => true);
    await onChainDataFetcher({}, checkPallet);
    expect(checkPallet).not.toHaveBeenCalled();
  },
);

it("preserves external Business and Call tabs, compact timeline arguments and the route ID", () => {
  const replace = vi.fn();
  useRouter.mockReturnValue({
    query: { id: `0_${hash}`, tab: "timeline" },
    replace,
  });
  const timeline = Object.freeze([
    {
      method: "fastTrack",
      args: [
        { name: "voting_period", value: 0 },
        { name: "delay", value: 10 },
      ],
      indexer: { blockTime: 2 },
    },
    { name: "externalPropose", indexer: { blockTime: 1 } },
  ]);
  render(externalProposalConfig, {
    ...externalPost,
    onchainData: {
      timeline,
      motions: [{ index: 0 }],
      preImage: { call: { section: "system" } },
    },
  });
  const { tabs, activeTabValue, onTabClick } = Tabs.mock.calls[0][0];
  expect(activeTabValue).toBe("timeline");
  expect(tabs.map((t) => t.value)).toEqual([
    "business",
    "call",
    "metadata",
    "timeline",
  ]);
  const rows = tabs[3].content.props.children[1].props.data;
  expect(rows[0].status).toEqual({
    Tag: DemocracyExternalTag,
    value: "externalPropose",
  });
  expect(rows[1].data).toEqual({
    votingPeriod: "0 blocks",
    delay: "10 blocks",
  });
  onTabClick(tabs[1]);
  expect(replace).toHaveBeenCalledWith(
    { query: { id: `0_${hash}`, tab: "call" } },
    null,
    { shallow: true },
  );
});

it("labels cleared public proposals and preserves unknown event names", () => {
  render(publicProposalConfig, {
    ...publicPost,
    onchainData: {
      timeline: [
        { name: "clearPublicProposals", indexer: { blockTime: 1 } },
        { method: "OtherEvent", indexer: { blockTime: 2 } },
      ],
    },
  });
  const { tabs } = Tabs.mock.calls[0][0];
  const rows = tabs[1].content.props.children[1].props.data;
  expect(rows[0].status.Tag).toBe(DemocracyProposalTag);
  expect(rows.map(({ status }) => status.value)).toEqual([
    "Cleared",
    "OtherEvent",
  ]);
});

it("defaults to metadata when a public proposal has no call", () => {
  render(publicProposalConfig, publicPost);
  const { tabs, activeTabValue } = Tabs.mock.calls[0][0];
  expect(activeTabValue).toBe("metadata");
  expect(tabs.map((t) => t.value)).toEqual(["metadata", "timeline"]);
});

it("falls back to Call when an external has no motions for the Business tab", () => {
  useRouter.mockReturnValue({ query: { tab: "business" } });
  render(externalProposalConfig, {
    ...externalPost,
    onchainData: { call: { section: "system" }, motions: [] },
  });
  const { tabs, activeTabValue } = Tabs.mock.calls[0][0];
  expect(activeTabValue).toBe("call");
  expect(tabs.map((t) => t.value)).toEqual(["call", "metadata", "timeline"]);
});

it("treats a link to referendum zero as final and does not mutate the timeline", async () => {
  const timeline = Object.freeze([
    { name: "Canceled", indexer: { blockHeight: 20, blockTime: 120000 } },
    {
      method: "Tabled",
      indexer: { blockHeight: 1, blockTime: 6000 },
      args: { referendumIndex: 0 },
    },
  ]);
  const main = render(publicProposalConfig, {
    ...publicPost,
    referendumIndex: 0,
    onchainData: { timeline },
  });
  expect(main.querySelector("aside").dataset.block).toBe("0");
  expect(main.querySelector("button")).toBeNull();
  expect(timeline[0].name).toBe("Canceled");
  await vi.advanceTimersByTimeAsync(12000);
  expect(backendApi.fetch).not.toHaveBeenCalled();
});
