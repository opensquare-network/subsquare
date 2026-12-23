import { getMotionStateArgs } from "next-common/utils/collective/result";
import getMotionBreadcrumbs from "next-common/utils/motion/breadcrumbs";
import { getShare2SNStext } from "next-common/utils/post/share";
import getPostTitleText from "next-common/utils/post/getPostTitleText";

export default function createMotionPostResource(config) {
  return {
    apiPath: config.apiPath,
    detailType: config.detailType,
    capabilities: {
      getPolkassemblyLink: config.getPolkassemblyLink,
      getTitle: (post) => getPostTitleText(post?.title) || "--",
      getBreadcrumbs(post, options) {
        return getMotionBreadcrumbs(config, post, options);
      },
      motion: {
        memberTitle: config.memberTitle,
        membersPath: config.membersPath,
        membersLabel: config.membersLabel,
        showAnnouncementNavigation: !!config.showAnnouncementNavigation,
        getTreasuryProposalLink(proposalIndex) {
          return `${config.treasuryProposalBasePath}/${proposalIndex}`;
        },
      },
      getShareText(post) {
        return getShare2SNStext(
          { title: getPostTitleText(post?.title) },
          {
            index: post?.motionIndex ?? post?.onchainData?.index,
            label: config.shareLabel,
          },
        );
      },
      getStateArgs(post) {
        return getMotionStateArgs(
          post?.onchainData?.state ?? post?.state,
          post?.onchainData?.timeline,
        );
      },
    },
  };
}
