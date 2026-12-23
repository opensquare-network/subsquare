import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import nextApi from "next-common/services/nextApi";
import {
  useAddReferendaAppendant,
  useReplaceReferendaAppendant,
} from "./appendant";
import { useProposalCommentCancelDownVote } from "./cancelDownVote";
import {
  useProposalCancelUpVote,
  useProposalCommentCancelUpVote,
} from "./cancelUpVote";
import {
  useCreateProposalComment,
  useCreateProposalCommentReply,
  useReplaceProposalComment,
} from "./comment";
import { useDeleteProposalComment } from "./deleteComment";
import { useProposalCommentDownVote } from "./downVote";
import { useProvideContext } from "./provideContext";
import { useProposalCommentUpVote, useProposalUpVote } from "./upVote";

const sign = vi.fn();
vi.mock("next-common/utils/sima/useSignSimaMessage", () => ({
  default: () => sign,
}));
vi.mock("next-common/services/nextApi", () => ({
  default: { post: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}));
vi.mock("next-common/hooks/useEnsureLogin", () => ({
  useEnsureLogin: () => ({ ensureLogin: async () => true }),
}));
vi.mock("next-common/context/post/usePostApiPath", () => ({
  default: () => "referenda",
}));
vi.mock("next-common/context/connectedAccount", () => ({
  useConnectedAccount: () => ({ address: "alice" }),
}));
vi.mock("next-common/context/user", () => ({ useUser: () => null }));
vi.mock("next-common/utils", () => ({ isSameAddress: (a, b) => a === b }));
vi.mock("next-common/utils/mixedChainUtil", () => ({}));
vi.mock("next-common/utils/viewfuncs", () => ({}));

function renderAction(useAction) {
  let action;
  function Probe() {
    action = useAction();
    return null;
  }
  renderToStaticMarkup(<Probe />);
  return action;
}

const up = { proposer: "alice", dataSource: "sima", reaction: 1 };
const post = {
  cid: "post-cid",
  referendumIndex: 42,
  refToPost: {
    postType: "fellowshipReferendum",
    referendumIndex: 0,
    indexer: { blockHeight: 123 },
  },
  reactions: [{ ...up, cid: "post-up" }],
};
const comment = {
  cid: "comment-cid",
  dataSource: "sima",
  reactions: [
    { ...up, cid: "comment-up" },
    { ...up, reaction: 0, cid: "comment-down" },
  ],
};
const indexer = {
  pallet: "fellowshipReferenda",
  object: "referendumInfoFor",
  proposed_height: 123,
  id: 0,
};
const real = { address: "bob", section: "proxy" };
const edit = {
  title: "Title",
  content: "body",
  contentType: "markdown",
  bannerCid: "banner",
  labels: ["label"],
};
const contentArgs = [edit.content, edit.contentType, real];
const contentFields = { content: "body", content_format: "subsquare_md", real };
const base = "sima/fellowship/referenda";
const comments = `${base}/0/comments`;
const reactions = `${comments}/comment-cid/reactions`;
const timestamp = 1750000000000;
const signed = { signature: "mock" };

beforeEach(() => {
  vi.spyOn(Date, "now").mockReturnValue(timestamp);
  sign.mockResolvedValue(signed);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

it.each([
  [
    useProvideContext,
    [edit, real],
    { action: "provide_context", indexer, title: "Title", ...contentFields },
    "post",
    base,
  ],
  [
    useAddReferendaAppendant,
    contentArgs,
    { action: "append_proposal", indexer, ...contentFields },
    "post",
    `${base}/42/appendants`,
  ],
  [
    useReplaceReferendaAppendant,
    [{ cid: "old" }, ...contentArgs],
    { action: "replace_appendant", cid: "old", ...contentFields },
    "post",
    `${base}/42/appendants/old`,
  ],
  [
    useCreateProposalComment,
    contentArgs,
    { action: "comment", indexer, ...contentFields },
    "post",
    comments,
  ],
  [
    useCreateProposalCommentReply,
    [comment, ...contentArgs],
    { action: "comment", cid: "comment-cid", ...contentFields },
    "post",
    `${comments}/comment-cid/replies`,
  ],
  [
    useReplaceProposalComment,
    [{ cid: "parent" }, comment, ...contentArgs],
    {
      action: "replace_comment",
      cid: "parent",
      old_comment_cid: "comment-cid",
      ...contentFields,
    },
    "patch",
    `${base}/post-cid/comments/comment-cid`,
  ],
  [
    useDeleteProposalComment,
    [comment],
    { action: "delete_comment", cid: "comment-cid" },
    "delete",
    `${comments}/comment-cid`,
  ],
  [
    useProposalUpVote,
    [],
    { action: "upvote_proposal", indexer },
    "post",
    `${base}/0/reactions`,
  ],
  [
    useProposalCancelUpVote,
    [],
    { action: "cancel_upvote", cid: "post-up" },
    "post",
    `${base}/0/reactions`,
  ],
  [
    useProposalCommentUpVote,
    [comment],
    { action: "upvote", cid: "comment-cid" },
    "post",
    reactions,
  ],
  [
    useProposalCommentCancelUpVote,
    [comment],
    { action: "cancel_upvote", cid: "comment-up" },
    "post",
    reactions,
  ],
  [
    useProposalCommentDownVote,
    [comment],
    { action: "downvote", cid: "comment-cid" },
    "post",
    reactions,
  ],
  [
    useProposalCommentCancelDownVote,
    [comment],
    { action: "cancel_downvote", cid: "comment-down" },
    "post",
    reactions,
  ],
])(
  "preserves the signed entity and endpoint for %s",
  async (hook, args, entity, method, path) => {
    const action = renderAction(hook);
    await action(post, ...args);
    expect(sign.mock.calls).toStrictEqual([[{ ...entity, timestamp }]]);
    expect(nextApi[method]).toHaveBeenCalledExactlyOnceWith(path, signed);
  },
);

it("keeps a zero reference index ahead of the on-chain appendant fallback", async () => {
  const append = renderAction(useAddReferendaAppendant);
  await append(
    { refToPost: post.refToPost, onchainData: { referendumIndex: 9 } },
    ...contentArgs,
  );
  expect(nextApi.post).toHaveBeenCalledExactlyOnceWith(
    `${base}/0/appendants`,
    signed,
  );
});

it("edits a linked off-chain discussion without signing or forwarding proxy fields", async () => {
  const provideContext = renderAction(useProvideContext);
  await provideContext(
    { _id: "42", refToPost: { postType: "post" } },
    edit,
    real,
  );
  expect(sign).not.toHaveBeenCalled();
  expect(nextApi.patch).toHaveBeenCalledExactlyOnceWith("referenda/42", edit);
});

const linked = {
  refToPost: { postType: "post", dataSource: "sima", cid: "discussion" },
};
it("rejects proposal context updates on SIMA discussions before signing", async () => {
  const provideContext = renderAction(useProvideContext);
  await expect(provideContext(linked, edit, real)).rejects.toThrow(
    "Editing SIMA discussion is not support",
  );
  expect(sign).not.toHaveBeenCalled();
  expect(nextApi.post).not.toHaveBeenCalled();
  expect(nextApi.patch).not.toHaveBeenCalled();
});

it("routes votes on a linked SIMA discussion by discussion CID", async () => {
  const vote = renderAction(useProposalUpVote);
  await vote(linked);
  expect(sign).toHaveBeenCalledExactlyOnceWith({
    action: "upvote",
    cid: "discussion",
    timestamp,
  });
  expect(nextApi.post).toHaveBeenCalledExactlyOnceWith(
    "sima/discussions/discussion/reactions",
    signed,
  );
});

it("keeps the discussion endpoint for linked SIMA comment edits", async () => {
  const replace = renderAction(useReplaceProposalComment);
  await replace({ ...linked, cid: "post-cid" }, null, comment, ...contentArgs);
  expect(nextApi.patch).toHaveBeenCalledExactlyOnceWith(
    "sima/discussions/post-cid/comments/comment-cid",
    signed,
  );
});
