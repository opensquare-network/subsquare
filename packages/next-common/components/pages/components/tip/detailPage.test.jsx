// @vitest-environment jsdom
import { TipTag } from "next-common/components/tags/state/treasury";
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { backendApi } from "next-common/services/nextApi";
import {
  usePost,
  usePostResource,
  usePostTitle,
} from "next-common/context/post";
import { useCommentBehavior } from "next-common/context/post/commentBehavior";
import { useCollectivePallet } from "next-common/context/collective";
import { usePageProps } from "next-common/context/page";
import { useChain, useChainSettings } from "next-common/context/chain";
import useBreadcrumbs from "next-common/components/layout/DetailLayout/useBreadcrumbs";
import CheckUnFinalizedBase from "next-common/components/checkUnFinalizedBase";
import Tabs from "next-common/components/tabs";
import useSubStorage from "next-common/hooks/common/useSubStorage";
import useCollectiveMembers from "next-common/utils/hooks/collectives/useCollectiveMembers";
import useAhmLatestHeight from "next-common/hooks/ahm/useAhmLatestheight";
import TreasuryTipDetailPage from "./detailPage";

vi.mock("next-common/context/page", () => ({
  usePageProperties: () => ({}),
  usePageProps: vi.fn(),
}));
vi.mock("next-common/context/chain", () => ({
  useChain: vi.fn(),
  useChainSettings: vi.fn(),
}));
vi.mock("next-common/services/nextApi", () => ({
  backendApi: { fetch: vi.fn() },
}));
// The server-side tests exercise the SS58 checksum with the real crypto library.
vi.mock("next-common/utils/viewfuncs/isPolkadotAddress", () => ({
  isPolkadotAddress: (value) => value === author,
}));
vi.mock("react-redux", () => ({ useSelector: (selector) => selector() }));
vi.mock("next-common/store/reducers/chainSlice", () => ({
  blockTimeSelector: () => 6000,
}));
vi.mock("next-common/store/reducers/userSlice", () => ({
  isEditingPostSelector: () => false,
}));
vi.mock("next-common/components/layout/DetailLayout", () => ({
  default: function Layout({ children }) {
    const breadcrumbs = useBreadcrumbs();
    const council = useCollectivePallet();
    return (
      <main
        data-council={council}
        data-path={breadcrumbs[1].path}
        data-hash={breadcrumbs[2].content}
      >
        {children}
      </main>
    );
  },
}));
vi.mock("next-common/noSima/context/articleActionsProvider", () => ({
  OffChainArticleActionsProvider: "article",
}));
vi.mock("next-common/noSima/context/commentActionsProvider", () => ({
  OffChainCommentActionsProvider: "section",
}));
vi.mock("next-common/components/detail/common/contentWithComment", () => ({
  default: ({ children }) => children,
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
      <h1
        data-share={capabilities.getShareText(post)}
        data-comment-mode={mode}
        data-authors={post.authors?.join(",")}
      >
        {title}
      </h1>
    );
  },
}));
vi.mock("next-common/components/detail/treasury/tip/meta", () => ({
  default: () => null,
}));
vi.mock("next-common/components/maybeSimaDiscussionArticleContent", () => ({
  default: () => null,
}));
vi.mock("next-common/context/api", () => ({
  useContextApi: () => ({
    query: { tips: { tips: vi.fn() } },
    consts: { tips: { tipCountdown: { toNumber: () => 10 } } },
  }),
}));
vi.mock("next-common/components/treasury/common/countdown", () => ({
  default: ({ startHeight, targetHeight }) =>
    `Countdown ${startHeight}-${targetHeight}`,
}));
vi.mock("next-common/components/styled/containers/titleContainer", () => ({
  NoticeWrapper: "div",
  StatisticTitleContainer: "div",
}));
vi.mock("next-common/components/layout/sidebar/rightBarWrapper", () => ({
  RightBarWrapper: "aside",
}));
vi.mock("next-common/components/styled/containers/secondaryCard", () => ({
  SecondaryCardDetail: "div",
}));
vi.mock("next-common/components/styled/flex", () => ({ default: "div" }));
vi.mock("next-common/components/styled/paragraph/statistic", () => ({
  default: "output",
}));
vi.mock("next-common/components/values/symbolBalance", () => ({
  default: ({ value }) => value,
}));
vi.mock("next-common/components/user/addressUser", () => ({
  default: ({ add }) => add,
}));
vi.mock(
  "next-common/components/pages/components/motion/vote/memberLinks",
  () => ({ default: () => null }),
);
vi.mock("next-common/context/windowSize", () => ({
  useWindowWidthContext: () => 1200,
}));
vi.mock("next-common/utils", () => ({
  isSameAddress: (a, b) => a === b,
  isAddressInGroup: (address, members) => members?.includes(address),
}));
vi.mock("next-common/lib/button/primary", () => ({ default: "button" }));
vi.mock("next-common/utils/hooks/useRealAddress", () => ({
  default: () => "Alice",
}));
vi.mock("next-common/hooks/common/useSubStorage", () => ({ default: vi.fn() }));
vi.mock("next-common/hooks/ahm/useAhmLatestheight", () => ({
  default: vi.fn(),
}));
vi.mock("next-common/utils/hooks/collectives/useCollectiveMembers", () => ({
  default: vi.fn(),
}));
vi.mock("next-common/context/migration/conditionalApi", () => ({
  MigrationConditionalApiProvider: ({
    children,
    requireHistorical,
    indexer,
  }) => (
    <div data-historical={requireHistorical} data-height={indexer?.blockHeight}>
      {children}
    </div>
  ),
}));
vi.mock("next-common/lib/dynamic/popup", () => ({
  default: () => () => <dialog open />,
}));
vi.mock("next/router", () => ({ useRouter: () => ({ query: {} }) }));
vi.mock("next-common/components/tabs", () => ({ default: vi.fn(() => null) }));
vi.mock("next-common/lib/dynamic/clientOnly", () => ({
  default: () => () => null,
}));
vi.mock("next-common/hooks/useTabSwitch", () => ({
  useTimelineTabSwitch: () => ({ isCompact: false }),
}));

const hash = `0x${"ab".repeat(32)}`;
const objectId = "6abda716122a21953955714f";
const author = "5C62Ck4UrFPiBtoCmeSrgF7x9yv9mn38446dhCpsi2mLHiFT";
let root, container;
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.useFakeTimers();
  container = document.createElement("div");
  root = createRoot(container);
  useChain.mockReturnValue("kusama");
  useChainSettings.mockReturnValue({});
  usePageProps.mockReturnValue({ id: `0_${hash}` });
  backendApi.fetch.mockResolvedValue({});
  useCollectiveMembers.mockReturnValue({ members: ["Alice", "Bob", "Chris"] });
  useAhmLatestHeight.mockReturnValue(49);
  useSubStorage.mockReturnValue({});
});
afterEach(() => {
  act(() => root.unmount());
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

function tip(state, data = {}) {
  return {
    _id: objectId,
    hash,
    height: 0,
    title: "Reward",
    authors: [author, "invalid"],
    onchainData: {
      hash,
      finder: "Alice",
      tippersCount: 9,
      meta: { closes: 50, tips: [["Bob", 1]] },
      state: { state, indexer: { blockHeight: 42 } },
      ...data,
    },
  };
}
function render(detail) {
  act(() => root.render(<TreasuryTipDetailPage detail={detail} />));
  return container.querySelector("main");
}

it.each([
  ["acala", "generalCouncil"],
  ["karura", "generalCouncil"],
  ["kusama", "council"],
])(
  "uses the right council on %s with off-chain actions and hash-based sharing",
  (chain, council) => {
    useChain.mockReturnValue(chain);
    const main = render(tip("NewTip"));
    expect(main.dataset).toMatchObject({
      council,
      path: "/treasury/tips",
      hash: "#0xabab",
    });
    expect(main.querySelector("article section h1").dataset).toMatchObject({
      commentMode: "discussion",
      share: "[polkadot] Tip #0xabab:Reward",
      authors: author,
    });
    expect(main.querySelector("output").textContent).toBe("1/2");
    expect(main.textContent).toContain("Endorse");
    expect(main.textContent).toContain("Retract tip");
  },
);

it("uses one live snapshot for countdown, votes and the close action", () => {
  useSubStorage.mockReturnValue({
    result: {
      toJSON: () => ({
        closes: 55,
        tips: [
          ["Alice", 1],
          ["Bob", 0],
        ],
      }),
    },
  });
  const detail = tip("NewTip");
  const main = render(detail);
  expect(useSubStorage).toHaveBeenCalledWith("tips", "tips", [hash], {
    skip: false,
  });
  expect(main.textContent).toContain("Countdown 45-55");
  expect(main.querySelector("output").textContent).toBe("2/2");
  expect(main.textContent).not.toContain("Close tip");
  useAhmLatestHeight.mockReturnValue(55);
  render(detail);
  expect(main.textContent).toContain("Close tip");
});

it("stops polling, closes open dialogs and switches to indexed votes and members on finalization", async () => {
  const main = render(tip("Tipping"));
  act(() => main.querySelector("button").click());
  expect(main.querySelector("dialog")).not.toBeNull();
  backendApi.fetch.mockResolvedValueOnce({
    result: {
      ...tip("TipClosed"),
      authors: [author, null, 42],
      title: ["legacy"],
    },
  });
  await act(async () => vi.advanceTimersByTimeAsync(6000));
  expect(backendApi.fetch.mock.calls[0][0]).toBe(`treasury/tips/0_${hash}`);
  expect(main.querySelector("dialog")).toBeNull();
  expect(main.querySelector("output").textContent).toBe("1/5");
  expect(main.querySelector("h1").dataset.authors).toBe(author);
  expect(main.querySelector("h1").textContent).toBe("--");
  expect(main.querySelector("[data-historical=true]").dataset.height).toBe(
    "42",
  );
  expect(main.textContent).not.toContain("Countdown");
  await vi.advanceTimersByTimeAsync(12000);
  expect(backendApi.fetch).toHaveBeenCalledOnce();
});

it.each([
  "TipClosed",
  "Closed",
  "TipRetracted",
  "Retracted",
  "TipSlashed",
  "Slashed",
  "Removed",
])("does not read live votes or show actions for %s", async (state) => {
  const main = render(tip(state));
  expect(useSubStorage).toHaveBeenCalledWith("tips", "tips", [null], {
    skip: true,
  });
  expect(useCollectiveMembers).not.toHaveBeenCalled();
  expect(main.querySelector("button")).toBeNull();
  expect(main.querySelector("output").textContent).toBe("1/5");
  await vi.advanceTimersByTimeAsync(12000);
  expect(backendApi.fetch).not.toHaveBeenCalled();
});

it("respects the scanner final flag when a legacy record still says NewTip", async () => {
  const main = render(
    tip("NewTip", { isFinal: true, indexer: { blockHeight: 0 } }),
  );
  expect(main.querySelector("[data-historical=true]").dataset.height).toBe("0");
  await vi.advanceTimersByTimeAsync(12000);
  expect(backendApi.fetch).not.toHaveBeenCalled();
});

it("does not show tip actions on an archived chain", () => {
  useChainSettings.mockReturnValue({
    modules: { treasury: { tips: { archived: true } } },
  });
  const main = render(tip("Tipping"));
  expect(main.textContent).not.toContain("Endorse");
  expect(main.textContent).not.toContain("Retract tip");
});

it.each([hash, `42_${hash}`])(
  "uses the bare hash on chain and the full ID on the backend for %s",
  async (id) => {
    usePageProps.mockReturnValue({ id });
    expect(render(null).dataset.hash).toBe("#0xabab");
    const { onChainDataFetcher, serverPostUrl, missingRetries } =
      CheckUnFinalizedBase.mock.calls[0][0];
    const getValue = vi.fn();
    const api = { query: { Tips: { Tips: { getValue } } } };
    const checkPallet = vi
      .fn()
      .mockReturnValueOnce(false)
      .mockReturnValueOnce(true);
    const signal = new AbortController().signal;
    await onChainDataFetcher(api, checkPallet, signal);
    expect(getValue).not.toHaveBeenCalled();
    await onChainDataFetcher(api, checkPallet, signal);
    expect(checkPallet).toHaveBeenCalledWith("Tips", "Tips");
    expect(getValue).toHaveBeenCalledWith(hash, { at: "best", signal });
    expect(missingRetries).toBe(2);
    expect(serverPostUrl).toBe(`treasury/tips/${id}`);
  },
);

it("never sends a MongoDB ID to the Tips pallet", async () => {
  usePageProps.mockReturnValue({ id: objectId });
  render(null);
  const { onChainDataFetcher } = CheckUnFinalizedBase.mock.calls[0][0];
  const checkPallet = vi.fn(() => true);
  await onChainDataFetcher({}, checkPallet);
  expect(checkPallet).not.toHaveBeenCalled();
});

it("labels retracted tips and leaves the opening call unchanged", () => {
  const indexer = { blockTime: 1 };
  render(
    tip("Retracted", {
      timeline: [
        { name: "tipNew", indexer },
        { name: "TipRetracted", indexer },
      ],
    }),
  );
  const { tabs } = Tabs.mock.calls[0][0];
  const rows = tabs[1].content.props.children[1].props.data;
  expect(rows.map(({ status }) => status.value)).toEqual([
    "tipNew",
    "Tip Retracted",
  ]);
});

it("keeps closed tip votes folded, including zero-value awards", () => {
  const indexer = { blockTime: 1 };
  render(
    tip("TipClosed", {
      timeline: [
        { method: "reportAwesome", indexer },
        { method: "tip", args: { award: 0, value: 10 }, indexer },
        { method: "TipClosed", indexer },
      ],
    }),
  );
  const { tabs } = Tabs.mock.calls[0][0];
  expect(tabs.map((tab) => tab.value)).toEqual(["metadata", "timeline"]);
  const rows = tabs[1].content.props.children[1].props.data;
  expect(rows).toHaveLength(2);
  expect(rows[0].map(({ status }) => status.value)).toEqual([
    "Report Awesome",
    "Tip",
  ]);
  expect(rows[0][1].data.Value.props.value).toBe(0);
  expect(rows[1].status).toEqual({
    Tag: TipTag,
    value: "Tip Closed",
  });
});
