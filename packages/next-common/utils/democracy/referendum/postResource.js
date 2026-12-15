import { getDemocracyStateArgs } from "next-common/utils/democracy/result";
import getPostTitleText from "next-common/utils/post/getPostTitleText";
import { getShare2SNStext } from "next-common/utils/post/share";
import {
  democracyReferendumConfig,
  getDemocracyReferendumIndex,
} from "./detailConfig";

const { apiPath, detailType, comments, listPath, votesPath } =
  democracyReferendumConfig;

export const democracyReferendumResource = {
  apiPath,
  detailType,
  capabilities: {
    comments,
    votesPath,
    getBreadcrumbs(post, { id } = {}) {
      return [
        { content: "Democracy" },
        { content: "Referenda", path: listPath },
        { content: `#${getDemocracyReferendumIndex(post) ?? id}` },
      ];
    },
    getStateArgs(post) {
      const data = post?.onchainData;
      if ((data?.state?.state ?? data?.state?.name) === "Finished") {
        return data.info?.finished ?? data.state.args;
      }
      return getDemocracyStateArgs(data?.state, data?.timeline);
    },
    getTitle: (post) => getPostTitleText(post?.title) || "--",
    getShareText(post) {
      return getShare2SNStext(
        { title: getPostTitleText(post?.title) },
        undefined,
        { label: "Referendum", index: getDemocracyReferendumIndex(post) },
      );
    },
  },
};
