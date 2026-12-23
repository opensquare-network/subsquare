import { isSameAddress } from "next-common/utils/isSameAddress";
import getPostTitleText from "next-common/utils/post/getPostTitleText";
import { getShare2SNStext } from "next-common/utils/post/share";
import { discussionConfig } from "./detailConfig";

const { apiPath, detailType, list, comments } = discussionConfig;

export const discussionResource = {
  apiPath,
  detailType,
  capabilities: {
    comments,
    editing: {
      supportsLabels: true,
      allowDiscussionLink: false,
      showProposalHistory: false,
      canDelete: (post, { editable, isAdmin }) =>
        (editable || isAdmin) && !post.sima,
    },
    getBreadcrumbs(post, { id } = {}) {
      return [list, { content: `#${post?.postUid ?? id}` }];
    },
    getTitle: (post) => getPostTitleText(post?.title) || "--",
    getShareText: (post) =>
      getShare2SNStext({ title: getPostTitleText(post?.title) }),
    isAuthor(post, user) {
      if (post?.dataSource === "sima") {
        return isSameAddress(post.proposer, user?.address);
      }
      return !!user?.username && post?.author?.username === user.username;
    },
  },
};
