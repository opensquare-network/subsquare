import { backendApi } from "../../services/nextApi";
import { POST_UPDATE_ACTION } from "./index";

export async function fetchAndUpdatePostForUrl(dispatch, url, signal) {
  if (!url) {
    return;
  }

  const { result: newPost } = await backendApi.fetch(url, {}, { signal });

  if (newPost && !signal?.aborted) {
    dispatch({
      type: POST_UPDATE_ACTION,
      post: newPost,
    });
  }
}
