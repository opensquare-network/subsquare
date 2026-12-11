import { getGov2ReferendumTitle } from "next-common/utils/gov2/title";
import { getShare2SNStext } from "next-common/utils/post/share";
import getReferendumBreadcrumbs from "next-common/utils/referendum/breadcrumbs";

export default function createReferendumPostResource(config) {
  return {
    apiPath: config.apiPath,
    capabilities: {
      comments: config.comments,
      getBreadcrumbs(_post, options) {
        return getReferendumBreadcrumbs(config, options);
      },
      getShareText(post) {
        return getShare2SNStext(
          { ...post, title: getGov2ReferendumTitle(post) },
          undefined,
          {
            index: post?.referendumIndex,
            label: config.shareLabel,
          },
        );
      },
      getTitle(post) {
        return post ? getGov2ReferendumTitle(post) : "--";
      },
      section: config.section,
    },
  };
}
