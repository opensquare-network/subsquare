import { detailPageCategory } from "next-common/utils/consts/business/category";
import { anyOf, isNumericId, isObjectId } from "next-common/utils/routeParams";

export const discussionConfig = {
  detailType: detailPageCategory.POST,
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
