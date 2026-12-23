import { encodeAddressToChain } from "next-common/services/address";
import { addressEllipsis } from "next-common/utils";
import { getMotionId } from "next-common/utils/motion";
import { getTitle } from "next-common/utils/post";
import { getPostLastActivityAt } from "next-common/utils/viewfuncs/postUpdatedTime";
import Chains from "../consts/chains";

export const PolkassemblyChains = [Chains.kusama, Chains.polkadot];

export const convertPolkassemblyReaction = (paReactions, chain) => {
  const flattened = Object.entries(paReactions || {}).flatMap(([r, entry]) =>
    Array.isArray(entry?.usernames) ? entry.usernames.map((u) => [r, u]) : [],
  );
  const reactions = flattened.map(([r, u]) => ({
    reaction: r === "👍" ? 1 : 0,
    user: {
      username: u,
      address: "",
      polkassemblyUserLink: `https://${chain}.polkassembly.io/user/${u}`,
      dataSource: "polkassembly",
    },
  }));

  return reactions;
};

export const convertPolkassemblyComment = (chain, comment) => {
  const address =
    comment.proposer && encodeAddressToChain(comment.proposer, chain);
  return {
    reactions: convertPolkassemblyReaction(comment.comment_reactions, chain),
    id: comment.id,
    content: comment.content,
    createdAt: comment.created_at,
    updatedAt: comment.updated_at,
    comment_source: comment.comment_source || "polkassembly",
    author: {
      username: comment.is_custom_username
        ? comment.username
        : address
        ? addressEllipsis(address)
        : comment.username,
      address,
      polkassemblyUserLink: `https://${chain}.polkassembly.io/user/${comment.username}`,
      dataSource: "polkassembly",
    },
  };
};

export const toPolkassemblyCommentListItem = (chain, item) => ({
  ...convertPolkassemblyComment(chain, item),
  replies: item.replies?.map((r) => convertPolkassemblyComment(chain, r)),
});

export const toFinancialMotionsListItem = (item) => {
  return {
    ...item,
    index: item.motionIndex,
    title: getTitle(item),
    author: item.author,
    address: item.proposer,
    status: item.state ?? "Unknown",
    detailLink: `/financial-council/motions/${getMotionId(item)}`,
    time: getPostLastActivityAt(item),
  };
};
