import { useCallback, useEffect } from "react";
import { usePostDispatch } from "next-common/context/post";
import { fetchAndUpdatePostForUrl } from "next-common/context/post/update";
import { useSelector } from "react-redux";
import { blockTimeSelector } from "next-common/store/reducers/chainSlice";

export default function useSubscribePost(url, isFinished) {
  const blockTime = useSelector(blockTimeSelector);
  const postDispatch = usePostDispatch();
  const onPostUpdated = useCallback(() => {
    fetchAndUpdatePostForUrl(postDispatch, url);
  }, [postDispatch, url]);

  useEffect(() => {
    if (isFinished == null || isFinished || !blockTime || !url) {
      return;
    }

    const interval = setInterval(
      () => {
        onPostUpdated();
      },
      parseInt(blockTime) || 12000,
    );
    return () => clearInterval(interval);
  }, [url, onPostUpdated, blockTime, isFinished]);
}
