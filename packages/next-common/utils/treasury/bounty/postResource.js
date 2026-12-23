import getPostTitleText from "next-common/utils/post/getPostTitleText";
import { getShare2SNStext } from "next-common/utils/post/share";

export default function createBountyPostResource(config) {
  return {
    apiPath: config.apiPath,
    detailType: config.detailType,
    capabilities: {
      getPolkassemblyLink: config.getPolkassemblyLink,
      getBreadcrumbs(post, { id } = {}) {
        return [
          { content: "Treasury" },
          { content: config.listLabel, path: config.listPath },
          { content: `#${post?.bountyIndex ?? id}` },
        ];
      },
      getTitle: (post) => getPostTitleText(post?.title) || "--",
      getShareText(post) {
        const share = config.shareLabel && {
          label: config.shareLabel,
          index: post.bountyIndex,
        };
        return getShare2SNStext({ title: getPostTitleText(post.title) }, share);
      },
      bounty: {
        hasAppendants: config.hasAppendants,
        childPath: config.childPath,
        papiPallet: config.papiPallet,
        getCurator: config.getCurator,
        finalStates: config.finalStates,
      },
    },
  };
}
