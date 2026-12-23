import { getGov2ReferendumTitle } from "next-common/utils/gov2/title";
import { getGov2ReferendumStateArgs } from "next-common/utils/gov2/result";
import { getShare2SNStext } from "next-common/utils/post/share";
import getReferendumBreadcrumbs, {
  getReferendumTrackPath,
} from "next-common/utils/referendum/breadcrumbs";

export default function createReferendumPostResource(config) {
  return {
    apiPath: config.apiPath,
    detailType: config.detailType,
    capabilities: {
      comments: config.comments,
      editing: config.editing,
      getBreadcrumbs(post, options) {
        return getReferendumBreadcrumbs(config, post, options);
      },
      getStateArgs(post) {
        return getGov2ReferendumStateArgs(post?.onchainData?.state);
      },
      getTrackPath(trackId) {
        return getReferendumTrackPath(config, trackId);
      },
      getShareText(post) {
        return getShare2SNStext(
          { ...post, title: getGov2ReferendumTitle(post) },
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
      getExplorerPaths: config.getExplorerPaths,
      getPolkassemblyLink: config.getPolkassemblyLink,
      showTranslations: config.showTranslations,
    },
  };
}
