import getPostTitleText from "next-common/utils/post/getPostTitleText";
import { getShare2SNStext } from "next-common/utils/post/share";
import { polkassemblyConfig } from "./detailConfig";

const { apiPath, detailType, list } = polkassemblyConfig;

export const polkassemblyResource = {
  apiPath,
  detailType,
  capabilities: {
    comments: { isPolkassemblyDiscussion: true, isUniversal: false },
    getTitle: (post) => getPostTitleText(post?.title) || "--",
    getShareText: (post) =>
      getShare2SNStext({ title: getPostTitleText(post?.title) }),
    getBreadcrumbs(post, { id } = {}) {
      return [list, { content: `#${post?.polkassemblyId ?? id}` }];
    },
  },
};
