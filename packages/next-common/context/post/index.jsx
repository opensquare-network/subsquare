import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useReducer,
} from "react";
import { isEqual } from "lodash-es";
import { useDetailType, usePageProperties } from "../page";
import { CommentBehaviorProvider } from "./commentBehavior";
import { getCommentBehavior } from "next-common/utils/comment/behavior";
import { getDemocracyStateArgs } from "next-common/utils/democracy/result";
import { detailPageCategory } from "../../utils/consts/business/category";
import getTreasuryProposalTitle from "next-common/utils/viewfuncs/treasury/getTreasuryProposalTitle";
import getAnnouncementTitle from "../../utils/alliance/title";
import sortTimeline from "next-common/utils/timeline/sort";

const PostContext = createContext(null);
const PostDispatchContext = createContext(null);
const PostResourceContext = createContext(null);
export const POST_UPDATE_ACTION = "UPDATE";

export function PostProvider({ children, post, resource = null }) {
  const [detail, dispatch] = useReducer(postReducer, post);
  // Embedded posts can be rendered outside a detail page.
  const { type } = usePageProperties();
  const detailType = resource?.detailType ?? type;
  const comments = resource?.capabilities?.comments;
  const behavior = useMemo(
    () => getCommentBehavior(detailType, comments),
    [detailType, comments],
  );

  useEffect(() => {
    dispatch({
      type: POST_UPDATE_ACTION,
      post,
    });
  }, [post]);

  return (
    <PostResourceContext.Provider value={resource}>
      <PostContext.Provider value={detail}>
        <PostDispatchContext.Provider value={dispatch}>
          <CommentBehaviorProvider value={behavior}>
            {children}
          </CommentBehaviorProvider>
        </PostDispatchContext.Provider>
      </PostContext.Provider>
    </PostResourceContext.Provider>
  );
}

function postReducer(currentPost, action) {
  if (action.type !== POST_UPDATE_ACTION) {
    throw new Error(`Unknown post action: ${action.type}`);
  }

  const newPost = action.post;
  if (isEqual(currentPost, newPost)) {
    return currentPost;
  }

  return newPost;
}

export function usePostDispatch() {
  return useContext(PostDispatchContext);
}

export function usePost() {
  return useContext(PostContext);
}

export function usePostResource() {
  return useContext(PostResourceContext);
}

export function usePostTitle() {
  const post = usePost();
  const resource = usePostResource();
  const type = useDetailType();

  if (resource?.capabilities?.getTitle) {
    return resource.capabilities.getTitle(post);
  }

  let title = post?.title || "--";
  if (detailPageCategory.TREASURY_PROPOSAL === type) {
    title = getTreasuryProposalTitle(post);
  } else if (detailPageCategory.ALLIANCE_ANNOUNCEMENT === type) {
    title = getAnnouncementTitle(post);
  }

  return title;
}

export function usePostOnChainData() {
  const post = useContext(PostContext);
  if (!post?.onchainData) {
    throw new Error("onchainData not existed");
  }

  return post?.onchainData;
}

export function usePostState() {
  const post = useContext(PostContext);
  return post?.onchainData?.state?.state || post?.onchainData?.state?.name;
}

export function usePostStateArgs() {
  const post = usePost();
  const resource = usePostResource();
  const { type } = usePageProperties();
  const getStateArgs = resource?.capabilities?.getStateArgs;
  if (getStateArgs) {
    return getStateArgs(post);
  }
  if (type === detailPageCategory.DEMOCRACY_REFERENDUM) {
    return getDemocracyStateArgs(
      post.onchainData.state,
      post.onchainData.timeline,
    );
  }
}

export function usePostStateInfo() {
  const post = useContext(PostContext);
  return post?.onchainData?.state;
}

export function useOnchainData() {
  const post = useContext(PostContext);
  if (!post?.onchainData) {
    throw new Error("No on chain data when call `useOnchainData`");
  }
  return post.onchainData;
}

export function useTimelineData() {
  const onchainData = useOnchainData();
  const timeline = onchainData?.timeline || [];
  return sortTimeline(timeline);
}

export function useReferendumApprovedOrThrow() {
  const onchainData = useOnchainData();
  if (!onchainData?.approved) {
    throw new Error("No approved data when call useReferendumApprovedOrThrow");
  }
  return onchainData?.approved;
}

export function useReferendumApprovedHeightOrThrow() {
  const approved = useReferendumApprovedOrThrow();
  return approved[0];
}
