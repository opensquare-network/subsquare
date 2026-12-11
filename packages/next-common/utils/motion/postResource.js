import { getMotionStateArgs } from "next-common/utils/collective/result";
import getMotionBreadcrumbs from "next-common/utils/motion/breadcrumbs";
import { getShare2SNStext } from "next-common/utils/post/share";

export default function createMotionPostResource(config) {
  return {
    apiPath: config.apiPath,
    capabilities: {
      getBreadcrumbs(post, pageId) {
        return getMotionBreadcrumbs(config, post, pageId);
      },
      getShareText(post) {
        return getShare2SNStext(post, undefined, {
          index: post?.motionIndex,
          label: config.shareLabel,
        });
      },
      getStateArgs(post) {
        return getMotionStateArgs(post?.onchainData?.state);
      },
    },
  };
}
