import { usePost, usePostDispatch } from "next-common/context/post";
import { fetchAndUpdatePostForUrl } from "next-common/context/post/update";
import usePostApiPath from "next-common/context/post/usePostApiPath";
import { useCallback } from "react";

export function useReloadPost() {
  const apiPath = usePostApiPath();
  const postDispatch = usePostDispatch();
  const post = usePost();

  return useCallback(async () => {
    return await fetchAndUpdatePostForUrl(
      postDispatch,
      `${apiPath}/${post._id}`,
    );
  }, [apiPath, post, postDispatch]);
}
