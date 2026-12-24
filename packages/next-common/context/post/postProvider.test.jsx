import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import useBreadcrumbs from "next-common/components/layout/DetailLayout/useBreadcrumbs";
import CheckUnFinalized from "next-common/components/referenda/checkUnFinalized";
import CheckUnFinalizedBase from "next-common/components/checkUnFinalizedBase";
import { useReferendaPallet } from "next-common/context/referenda/pallet";
import referendaPallets from "next-common/utils/referendum/pallets";
import { PostProvider, usePostStateArgs, useTimelineData } from "./index";
import PendingMotion from "next-common/components/motion/checkUnFinalized";
import { useCommentBehavior } from "./commentBehavior";
import usePostApiPath from "./usePostApiPath";
import MotionPostProvider from "./MotionPostProvider";
import PolkassemblyPostProvider from "./PolkassemblyPostProvider";
import ReferendumPostProvider from "./ReferendumPostProvider";
import DemocracyReferendumPostProvider from "./DemocracyReferendumPostProvider";
import PendingDemocracyReferendum from "next-common/components/democracy/referendum/checkUnFinalized";

vi.mock("next-common/context/chain", () => ({ useChain: () => "polkadot" }));

let page;
const getBestBlocks = vi.fn();
vi.mock("next-common/context/papi", () => ({
  useContextPapi: () => ({ client: { getBestBlocks } }),
}));
vi.mock("next-common/services/nextApi", () => ({
  backendApi: { fetch: vi.fn() },
}));
vi.mock("next-common/components/checkUnFinalizedBase", () => ({
  default: vi.fn(() => null),
}));
vi.mock("next-common/context/page", () => ({
  usePageProperties: () => page,
  usePageProps: () => page.props,
}));
vi.mock("next-common/context/referenda/pallet", () => ({
  useReferendaPallet: vi.fn(),
}));
vi.mock("next-common/context/collective", async (importOriginal) => ({
  ...(await importOriginal()),
  useCollectivePallet: () => "communityCouncil",
}));

function readDetail(Provider, route, post, track) {
  const id = route.split("/").pop();
  page = { id, props: { id } };
  let detail;
  function Probe() {
    detail = {
      behavior: useCommentBehavior(),
      breadcrumbs: useBreadcrumbs({ track }),
      apiPath: usePostApiPath(),
      stateArgs: usePostStateArgs(),
    };
    return null;
  }
  renderToStaticMarkup(
    <Provider post={post}>
      <Probe />
    </Provider>,
  );
  return detail;
}

describe("detail provider integration", () => {
  it("sorts a timeline without mutating the post snapshot", () => {
    page = {};
    const timeline = Object.freeze([
      { indexer: { blockTime: 2 } },
      { indexer: { blockTime: 1 } },
    ]);
    function Probe() {
      return useTimelineData()
        .map((item) => item.indexer.blockTime)
        .join(",");
    }
    expect(
      renderToStaticMarkup(
        <PostProvider post={{ onchainData: { timeline } }}>
          <Probe />
        </PostProvider>,
      ),
    ).toBe("1,2");
    expect(timeline[0].indexer.blockTime).toBe(2);
  });

  it.each([
    ["42_0xabcd", "0xabcd"],
    ["0xabcd", "0xabcd"],
    ["0", "0xabcd"],
    ["631b005926905684f9e8b850", null],
    ["123456789012345678901234", null],
  ])("queries the pending motion hash for %s", async (id, expected) => {
    page = {};
    renderToStaticMarkup(
      <MotionPostProvider post={null}>
        <PendingMotion id={id} />
      </MotionPostProvider>,
    );
    const { onChainDataFetcher, serverPostUrl, missingRetries } =
      CheckUnFinalizedBase.mock.lastCall[0];
    getBestBlocks
      .mockReset()
      .mockResolvedValueOnce([{ hash: "head" }])
      .mockResolvedValueOnce([{ hash: "next" }]);
    const signal = new AbortController().signal;
    const getValue = vi.fn();
    const CommunityCouncil = {
      ProposalOf: { getValue },
      Proposals: { getValue: vi.fn(async () => ["0xabcd"]) },
      Voting: {
        getEntries: vi.fn(async () => [
          { keyArgs: ["0xdead"], value: { index: 0 } },
          { keyArgs: ["0xabcd"], value: { index: 0 } },
        ]),
      },
    };
    const lookup = () =>
      onChainDataFetcher({ query: { CommunityCouncil } }, () => true, signal);
    await lookup();
    if (id === "0") {
      const options = { at: "head", signal };
      expect(CommunityCouncil.Proposals.getValue).toHaveBeenCalledWith(options);
      expect(CommunityCouncil.Voting.getEntries).toHaveBeenCalledWith(options);
      expect(getValue).toHaveBeenCalledWith(expected, options);
      await lookup();
      expect(getValue).toHaveBeenLastCalledWith(expected, {
        at: "next",
        signal,
      });
    } else {
      expect(getBestBlocks).not.toHaveBeenCalled();
      if (expected)
        expect(getValue).toHaveBeenCalledWith(expected, { at: "best", signal });
      else expect(getValue).not.toHaveBeenCalled();
    }
    if (expected) expect(missingRetries).toBe(2);
    expect(serverPostUrl).toBe(`community-council/motions/${id}`);
  });
  it.each(["0", "631b005926905684f9e8b850", "123456789012345678901234"])(
    "checks pending Democracy referendum %s without treating an ObjectId as an index",
    async (id) => {
      page = { props: { id } };
      renderToStaticMarkup(
        <DemocracyReferendumPostProvider post={null}>
          <PendingDemocracyReferendum id={id} />
        </DemocracyReferendumPostProvider>,
      );
      const { onChainDataFetcher, serverPostUrl } =
        CheckUnFinalizedBase.mock.calls.at(-1)[0];
      const getValue = vi.fn();
      const signal = new AbortController().signal;
      await onChainDataFetcher(
        { query: { Democracy: { ReferendumInfoOf: { getValue } } } },
        () => true,
        signal,
      );
      if (id === "0")
        expect(getValue).toHaveBeenCalledWith(0, { at: "best", signal });
      else expect(getValue).not.toHaveBeenCalled();
      expect(serverPostUrl).toBe(`democracy/referendums/${id}`);
    },
  );

  it("provides Democracy state, comment filters and API routing through the resource", () => {
    const detail = readDetail(
      DemocracyReferendumPostProvider,
      "/democracy/referenda/4",
      {
        referendumIndex: 4,
        onchainData: {
          state: { state: "Executed", data: [4, true] },
          timeline: [],
        },
      },
    );
    expect(detail.stateArgs).toEqual({ isOk: true });
    expect(detail.behavior).toMatchObject({
      mode: "referendum",
      voteTagKind: "democracy",
    });
    expect(detail.apiPath).toBe("democracy/referendums");
    expect(detail.breadcrumbs.at(-1).content).toBe("#4");
  });

  it("does not inherit the surrounding page's comments in an embedded post", () => {
    page = { type: "referenda" };
    function Probe() {
      expect(useCommentBehavior()).toMatchObject({
        showDownVote: false,
        canSaveDefaultFilter: false,
        mode: "discussion",
        voteTagKind: null,
      });
      return null;
    }
    renderToStaticMarkup(
      <PostProvider>
        <Probe />
      </PostProvider>,
    );
  });

  it.each([null, {}, { apiPath: "" }])(
    "requires an API path even on a legacy page with resource %j",
    (resource) => {
      page = { type: "fellowship/members" };
      function Probe() {
        return usePostApiPath();
      }
      expect(() =>
        renderToStaticMarkup(
          <PostProvider resource={resource}>
            <Probe />
          </PostProvider>,
        ),
      ).toThrow(/post resource/i);
    },
  );

  it("uses explicit comment options and defaults independently of the API path", () => {
    page = {};
    const resource = {
      apiPath: "gov2/referendums",
      capabilities: { comments: { showDownVote: true } },
    };
    function Comment() {
      const behavior = useCommentBehavior();
      expect(behavior).toMatchObject({
        mode: "discussion",
        canSaveDefaultFilter: false,
        showDownVote: true,
        voteTagKind: null,
      });
      return null;
    }
    renderToStaticMarkup(
      <PostProvider resource={resource}>
        <Comment />
      </PostProvider>,
    );
  });

  it("provides Polkassembly behavior without a ContentWithComment wrapper", () => {
    const { behavior, breadcrumbs, apiPath } = readDetail(
      PolkassemblyPostProvider,
      "/polkassembly/posts/0",
      { polkassemblyId: 0 },
    );
    expect(apiPath).toBe("polkassembly-discussions");
    expect(breadcrumbs).toEqual([
      { content: "Polkassembly", path: "/polkassembly/discussions" },
      { content: "#0" },
    ]);
    expect(behavior).toMatchObject({
      isPolkassemblyDiscussion: true,
      isUniversal: false,
    });
  });

  it.each([
    [referendaPallets.openGov, "Referenda", "gov2/referendums"],
    [
      referendaPallets.fellowship,
      "FellowshipReferenda",
      "fellowship/referenda",
    ],
    [
      referendaPallets.ambassador,
      "AmbassadorReferenda",
      "ambassador/referenda",
    ],
  ])(
    "checks the correct storage and API for a pending %s post",
    async (pallet, storage, path) => {
      page = {};
      useReferendaPallet.mockReturnValue(pallet);
      renderToStaticMarkup(
        <ReferendumPostProvider post={null}>
          <CheckUnFinalized id="0" />
        </ReferendumPostProvider>,
      );
      const { onChainDataFetcher, serverPostUrl } =
        CheckUnFinalizedBase.mock.lastCall[0];
      const getValue = vi.fn();
      const checkPallet = vi.fn(() => true);
      const query = { [storage]: { ReferendumInfoFor: { getValue } } };
      const signal = new AbortController().signal;
      await onChainDataFetcher({ query }, checkPallet, signal);
      expect(checkPallet).toHaveBeenCalledWith(storage, "ReferendumInfoFor");
      expect(getValue).toHaveBeenCalledWith(0, { at: "best", signal });
      expect(serverPostUrl).toBe(`${path}/0`);
    },
  );

  it.each([
    [referendaPallets.openGov, "referenda", "referendum", "openGov"],
    [
      referendaPallets.fellowship,
      "fellowship/referenda",
      "discussion",
      "fellowship",
    ],
    [referendaPallets.ambassador, "ambassador/referenda", "discussion", null],
  ])(
    "uses the %s resource for comments, state and breadcrumbs",
    (pallet, type, mode, voteTagKind) => {
      useReferendaPallet.mockReturnValue(pallet);
      const post = {
        referendumIndex: 0,
        onchainData: {
          state: { name: "Executed", args: { result: { ok: null } } },
          trackInfo: { id: 1, name: "root" },
        },
      };
      const read = (detail, track) =>
        readDetail(ReferendumPostProvider, `/${type}/7`, detail, track);
      const { behavior, breadcrumbs, stateArgs } = read(post);
      const openGov = pallet === referendaPallets.openGov;
      expect(behavior).toMatchObject({
        mode,
        voteTagKind,
        canSaveDefaultFilter: openGov,
        showDvTag: openGov,
        showDownVote: openGov,
      });
      expect(stateArgs).toEqual({ isOk: true });
      expect(breadcrumbs[1].path).toMatch(/\/tracks\/1$/);
      expect(breadcrumbs.at(-1).content).toBe("#0");
      expect(read(post, { id: 0, name: "root" }).breadcrumbs[1].path).toMatch(
        /\/tracks\/0$/,
      );
      const pending = read(null);
      expect(pending.breadcrumbs).toHaveLength(2);
      expect(pending.breadcrumbs.at(-1).content).toBe("#7");
    },
  );

  it("uses the motion resource before the post is available and after it loads", () => {
    const route = "/community-council/motions/100_0xabcdef";
    const pending = readDetail(MotionPostProvider, route, null);
    expect(pending.apiPath).toBe("community-council/motions");
    expect(pending.breadcrumbs.at(-1).content).toBe("0xabcd");
    const detail = readDetail(MotionPostProvider, route, {
      motionIndex: 0,
      onchainData: { state: "Executed" },
    });
    expect(detail.breadcrumbs.at(-1).content).toBe(0);
    expect(detail.stateArgs).toEqual({ isOk: true });
    expect(detail.behavior.mode).toBe("discussion");
  });
});
