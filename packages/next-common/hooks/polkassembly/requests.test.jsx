// @vitest-environment jsdom
import React from "react";
import { createRoot } from "react-dom/client";
import { act } from "react-dom/test-utils";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { backendApi } from "next-common/services/nextApi";
import { usePolkassemblyPostData } from "./usePolkassemblyPostData";
import {
  PolkassemblyCommentRepliesProvider,
  usePolkassemblyCommentRepliesContext,
} from "./usePolkassemblyCommentReply";
import { usePostCommentsData } from "../usePostComments";

let chain, root, view, post, nativeComments, requests;
vi.mock("next-common/context/chain", () => ({ useChain: () => chain }));
vi.mock("next-common/context/post", () => ({ usePost: () => post }));
vi.mock("next-common/context/post/comments", () => ({
  useComments: () => nativeComments,
}));
vi.mock("next-common/services/nextApi", () => ({
  backendApi: { fetch: vi.fn() },
}));
vi.mock("next-common/services/address", () => ({
  encodeAddressToChain: vi.fn(),
}));
vi.mock("next-common/utils", () => ({ addressEllipsis: vi.fn() }));
vi.mock("next-common/utils/post", () => ({ getTitle: vi.fn() }));
vi.mock("next-common/utils/motion", () => ({ getMotionId: vi.fn() }));
vi.mock("next-common/utils/viewfuncs/postUpdatedTime", () => ({
  getPostLastActivityAt: vi.fn(),
}));

function External() {
  view = {
    ...usePolkassemblyPostData(post),
    ...usePolkassemblyCommentRepliesContext(),
  };
  return null;
}
function Mixed() {
  view = usePostCommentsData();
  return null;
}
async function render(id, type, Component = External) {
  post = { polkassemblyId: id, polkassemblyPostType: type };
  await act(async () =>
    root.render(
      <PolkassemblyCommentRepliesProvider {...post}>
        <Component />
      </PolkassemblyCommentRepliesProvider>,
    ),
  );
}
function data(name) {
  return {
    comments: [{ id: name, username: name }],
    post_reactions: { "👍": { usernames: [name] } },
  };
}
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  chain = "polkadot";
  root = createRoot(document.createElement("div"));
  requests = [];
  backendApi.fetch.mockImplementation((path, params, { signal }) => {
    const pending = Promise.withResolvers();
    requests.push({ ...pending, path, params, signal });
    return pending.promise;
  });
});
afterEach(() => {
  act(() => root.unmount());
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

it("accepts ID zero and ignores late comments, reactions and replies after a switch", async () => {
  await render(0);
  expect(requests[0]).toMatchObject({
    path: "polkassembly-comments",
    params: { postId: 0, postType: "discussion" },
  });
  expect(requests[1].path).toBe("polkassembly-comments/discussion/0/replies");
  const staleReload = view.fetchPolkassemblyCommentReplies;
  await render(1);
  expect(requests.slice(0, 2).every(({ signal }) => signal.aborted)).toBe(true);
  await act(async () => {
    requests[2].resolve({ result: data("new") });
    requests[3].resolve({ result: { new: [1] } });
  });
  await act(async () => {
    requests[0].resolve({ result: data("old") });
    requests[1].resolve({ result: { old: [1] } });
    await staleReload();
  });
  expect(requests).toHaveLength(4);
  expect(view).toMatchObject({
    comments: [{ id: "new" }],
    postReactions: [{ user: { username: "new" } }],
    polkassemblyCommentReplies: { new: [1] },
  });
  await render(0);
  expect(requests).toHaveLength(6);
  expect(view).toMatchObject({
    comments: [],
    postReactions: [],
    polkassemblyCommentReplies: null,
    loadingComments: true,
    isPolkassemblyCommentRepliesLoading: true,
  });
  await render(null);
  expect(view).toMatchObject({
    comments: [],
    loadingComments: false,
    isPolkassemblyCommentRepliesLoading: false,
  });
  expect(requests).toHaveLength(6);
});

it("keeps the latest reply refresh and releases both requests on unmount", async () => {
  await render(2, "referendum");
  const reload = view.fetchPolkassemblyCommentReplies;
  const first = reload();
  const second = reload();
  expect(requests[2].signal.aborted).toBe(true);
  await act(async () => {
    requests[3].resolve({ result: { current: [] } });
    await second;
    requests[2].resolve({ result: { stale: [] } });
    await first;
  });
  expect(view.polkassemblyCommentReplies).toEqual({ current: [] });
  act(() => root.render(null));
  expect(requests.every(({ signal }) => signal.aborted)).toBe(true);
  await reload();
  expect(requests).toHaveLength(4);
});

it("scopes the cache by chain and type and preserves sorting and last-duplicate wins", async () => {
  await render(3);
  await act(async () =>
    requests[0].resolve({
      result: {
        comments: [
          { id: 1, content: "old" },
          { id: 2, created_at: "2026-03-02" },
          { id: 1, created_at: "2026-03-01", content: "new" },
        ],
        post_reactions: { "👍": { usernames: ["alice"] }, other: {} },
      },
    }),
  );
  expect(view.comments.map((c) => c.id)).toEqual([1, 2]);
  expect(view.comments[0].content).toBe("new");
  expect(view.commentsCount).toBe(3);
  expect(view.postReactions[0].user.polkassemblyUserLink).toContain(
    "polkadot.",
  );
  chain = "kusama";
  await render(3);
  expect(view.postReactions).toEqual([]);
  await act(async () => requests[2].resolve({ result: data("bob") }));
  expect(view.postReactions[0].user.polkassemblyUserLink).toContain("kusama.");
  await render(3, "referendum");
  expect(requests[4].params.postType).toBe("referendum");
  expect(view.loadingComments).toBe(true);
  chain = "polkadot";
  await render(3);
  expect(requests).toHaveLength(7);
  expect(view.comments[0].content).toBe("new");
});

it("does not cache a timeout or failed response and clears loading", async () => {
  vi.useFakeTimers();
  await render(4);
  await act(async () => {
    requests[1].reject(new Error("offline"));
    vi.advanceTimersByTime(12000);
  });
  expect(requests[0].signal.aborted).toBe(true);
  expect(view).toMatchObject({
    loadingComments: false,
    isPolkassemblyCommentRepliesLoading: false,
  });
  await render(undefined);
  await render(4);
  await act(async () => requests[2].resolve({ error: { status: 500 } }));
  expect(view.loadingComments).toBe(false);
  await render(undefined);
  await render(4);
  expect(requests).toHaveLength(6);
  expect(view.loadingComments).toBe(true);
});

it("does not request or merge Polkassembly data on Collectives", async () => {
  chain = "collectives";
  nativeComments = { items: [{ _id: "native", replies: [] }] };
  await render(7, "referendum", Mixed);
  expect(requests).toHaveLength(0);
  expect(view).toMatchObject({ loading: false, commentsData: nativeComments });

  await render(7, "referendum", External);
  expect(requests).toHaveLength(0);
  expect(view).toMatchObject({
    comments: [],
    loadingComments: false,
    isPolkassemblyCommentRepliesLoading: false,
  });
});

it("renders native comments without waiting and merges external replies for the current mixed thread", async () => {
  nativeComments = { items: [{ _id: "native", replies: [] }] };
  await render(5, "referendum", Mixed);
  expect(view.loading).toBe(false);
  expect(view.commentsData).toEqual(nativeComments);
  await act(async () => {
    requests[0].resolve({
      result: {
        comments: [
          { id: "external", replies: [{ id: "r", created_at: "2026-01-02" }] },
        ],
      },
    });
    requests[1].resolve({
      result: { external: [{ _id: "local", createdAt: "2026-01-01" }] },
    });
  });
  const external = view.commentsData.items.find(
    (item) => item.id === "external",
  );
  expect(external.replies.map((item) => item.comment_source)).toEqual([
    "subsquare-reply-to-polkassembly-comment",
    "polkassembly",
  ]);
  expect(nativeComments.items).toHaveLength(1);
  await render(6, "referendum", Mixed);
  expect(view.loading).toBe(false);
  expect(view.commentsData).toEqual(nativeComments);
});
