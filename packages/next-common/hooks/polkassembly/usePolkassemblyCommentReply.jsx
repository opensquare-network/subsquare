import React, { createContext, useContext, useEffect, useState } from "react";
import usePolkassemblyPost from "./usePolkassemblyPost";
import { backendApi } from "next-common/services/nextApi";

const PolkassemblyCommentRepliesContext = createContext();

export function PolkassemblyCommentRepliesProvider({
  children,
  polkassemblyId,
  polkassemblyPostType,
}) {
  const post = usePolkassemblyPost(polkassemblyId, polkassemblyPostType);
  const [response, setResponse] = useState(null);

  useEffect(() => {
    if (!post) return;
    const path = `polkassembly-comments/${post.type}/${post.id}/replies`;
    let active = true;
    let controller;
    async function reload() {
      // A reply mutation can finish after navigation or trigger overlapping reloads.
      if (!active) return;
      controller?.abort();
      controller = new AbortController();
      const { signal } = controller;
      try {
        const { result } = await backendApi.fetch(path, {}, { signal });
        if (!signal.aborted)
          setResponse({ post, reload, replies: result ?? null });
      } catch {
        if (!signal.aborted) setResponse({ post, reload, replies: null });
      }
    }
    setResponse({ post, reload });
    reload();
    return () => {
      active = false;
      controller.abort();
    };
  }, [post]);

  const current = response?.post === post ? response : null;
  return (
    <PolkassemblyCommentRepliesContext.Provider
      value={{
        polkassemblyCommentReplies: current?.replies ?? null,
        fetchPolkassemblyCommentReplies: current?.reload,
        isPolkassemblyCommentRepliesLoading:
          !!post && current?.replies === undefined,
      }}
    >
      {children}
    </PolkassemblyCommentRepliesContext.Provider>
  );
}

export function usePolkassemblyCommentRepliesContext() {
  return useContext(PolkassemblyCommentRepliesContext) || {};
}
