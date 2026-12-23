import { anyOf, isNumericId, isObjectId } from "next-common/utils/routeParams";

export const discussionConfig = {
  apiPath: "posts",
  list: { content: "Discussions", path: "/discussions" },
  validateId: anyOf(isNumericId, isObjectId),
  comments: {
    mode: "discussion",
    directPostType: "post",
    isUniversal: false,
    shouldUsePostDataSourceForSima: true,
  },
};
