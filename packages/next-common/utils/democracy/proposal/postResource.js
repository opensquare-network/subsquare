import getPostTitleText from "next-common/utils/post/getPostTitleText";
import { getShare2SNStext } from "next-common/utils/post/share";

export default function createDemocracyProposalPostResource(config) {
  return {
    apiPath: config.apiPath,
    detailType: config.detailType,
    capabilities: {
      getPolkassemblyLink: config.getPolkassemblyLink,
      getTitle: (post) => getPostTitleText(post?.title) || "--",
      getBreadcrumbs(post, { id } = {}) {
        return [
          { content: "Democracy" },
          { content: config.listLabel, path: config.listPath },
          { content: `#${config.getBreadcrumbIndex(post, id)}` },
        ];
      },
      getShareText(post) {
        return getShare2SNStext(
          { title: getPostTitleText(post?.title) },
          {
            label: config.shareLabel,
            index: config.getShareIndex?.(post),
          },
        );
      },
      democracyProposal: {
        getId: config.getId,
        hasSeconds: config.hasSeconds,
        finalStates: config.finalStates,
      },
    },
  };
}
