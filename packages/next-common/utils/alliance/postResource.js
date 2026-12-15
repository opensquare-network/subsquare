import { getShare2SNStext } from "next-common/utils/post/share";
import getPostTitleText from "next-common/utils/post/getPostTitleText";
import getAnnouncementBreadcrumbName from "./announcementBread";
import { announcementConfig, getAnnouncementCid } from "./announcement";

const { apiPath, detailType, listPath } = announcementConfig;

export const announcementResource = {
  apiPath,
  detailType,
  capabilities: {
    comments: { mode: "discussion" },
    getTitle(post) {
      return getPostTitleText(post?.title) || getAnnouncementCid(post) || "--";
    },
    getBreadcrumbs(post, { id } = {}) {
      return [
        { content: "Alliance" },
        { content: "Announcements", path: listPath },
        { content: getAnnouncementBreadcrumbName(id, post) },
      ];
    },
    getShareText(post) {
      return getShare2SNStext(
        { title: getPostTitleText(post?.title) },
        undefined,
        {
          label: "Alliance announcement",
          index: getAnnouncementCid(post),
        },
      );
    },
  },
};
