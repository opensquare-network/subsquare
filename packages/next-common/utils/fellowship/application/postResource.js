import { addressEllipsis } from "next-common/utils";
import { isSameAddress } from "next-common/utils/isSameAddress";
import getPostTitleText from "next-common/utils/post/getPostTitleText";
import { getShare2SNStext } from "next-common/utils/post/share";
import { applicationConfig, getApplicationId } from "./detailConfig";
import { getTerminationActions } from "./termination";

const { apiPath, detailType, breadcrumbs } = applicationConfig;

export const applicationResource = {
  apiPath,
  detailType,
  capabilities: {
    comments: { mode: "discussion", directPostType: "fellowshipApplication" },
    editing: { getTerminationActions },
    getTitle: (post) => getPostTitleText(post?.title) || "--",
    getState: (post) => post?.status,
    getShareText: (post) =>
      getShare2SNStext({ title: getPostTitleText(post?.title) }),
    isAuthor: (post, user) => isSameAddress(post?.proposer, user?.address),
    getBreadcrumbs(post, { id } = {}) {
      const address = addressEllipsis(post?.applicant);
      return [
        ...breadcrumbs,
        { content: address || `#${getApplicationId(post) ?? id}` },
      ];
    },
  },
};
