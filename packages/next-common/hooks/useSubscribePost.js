import { useEffect } from "react";
import { usePostDispatch } from "next-common/context/post";
import { fetchAndUpdatePostForUrl } from "next-common/context/post/update";
import { useSelector } from "react-redux";
import { blockTimeSelector } from "next-common/store/reducers/chainSlice";

export default function useSubscribePost(url, isFinished) {
  const blockTime = useSelector(blockTimeSelector);
  const postDispatch = usePostDispatch();

  useEffect(() => {
    if (isFinished == null || isFinished || !blockTime || !url) {
      return;
    }

    const controller = new AbortController();
    let inFlight = false;

    async function poll() {
      if (inFlight) {
        return;
      }

      inFlight = true;
      try {
        await fetchAndUpdatePostForUrl(postDispatch, url, controller.signal);
      } finally {
        inFlight = false;
      }
    }

    const interval = setInterval(poll, parseInt(blockTime) || 12000);
    return () => {
      clearInterval(interval);
      controller.abort();
    };
  }, [url, postDispatch, blockTime, isFinished]);
}
