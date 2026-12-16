import { useEffect, useState } from "react";
import { uniqBy } from "lodash-es";
import QuickLRU from "quick-lru";
import usePolkassemblyPost from "./usePolkassemblyPost";
import { backendApi } from "next-common/services/nextApi";
import {
  convertPolkassemblyReaction,
  toPolkassemblyCommentListItem,
} from "next-common/utils/polkassembly";

const dataCache = new QuickLRU({ maxSize: 100 });
const emptyData = { comments: [], postReactions: [], commentsCount: 0 };

function getPostData(result, chain) {
  const rows = Array.isArray(result.comments) ? result.comments : [];
  const comments = uniqBy([...rows].reverse(), "id")
    .map((item) => toPolkassemblyCommentListItem(chain, item))
    .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
  return {
    comments,
    postReactions: convertPolkassemblyReaction(result.post_reactions, chain),
    commentsCount: rows.length,
  };
}

export function usePolkassemblyPostData({
  polkassemblyId,
  polkassemblyPostType,
}) {
  const post = usePolkassemblyPost(polkassemblyId, polkassemblyPostType);
  const [response, setResponse] = useState(null);

  useEffect(() => {
    if (!post) return;
    const { chain, type, id } = post;
    const key = `${chain}:${type}:${id}`;
    const cached = dataCache.get(key);
    if (cached) {
      setResponse({ post, data: cached });
      return;
    }

    const controller = new AbortController();
    const { signal } = controller;
    const timer = setTimeout(() => {
      controller.abort();
      setResponse({ post, data: emptyData });
    }, 12000);
    async function load() {
      try {
        const { result } = await backendApi.fetch(
          "polkassembly-comments",
          { postId: id, postType: type },
          { signal },
        );
        if (signal.aborted) return;
        const data = result ? getPostData(result, chain) : emptyData;
        if (result) dataCache.set(key, data);
        setResponse({ post, data });
      } catch (error) {
        if (!signal.aborted) {
          console.error(error);
          setResponse({ post, data: emptyData });
        }
      } finally {
        clearTimeout(timer);
      }
    }
    load();
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [post]);

  const data = response?.post === post ? response.data : null;
  return { ...(data ?? emptyData), loadingComments: !!post && !data };
}
