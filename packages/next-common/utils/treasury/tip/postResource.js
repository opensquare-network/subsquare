import hashEllipsis from "next-common/utils/hashEllipsis";
import getPostTitleText from "next-common/utils/post/getPostTitleText";
import { getShare2SNStext } from "next-common/utils/post/share";
import { getTipHash } from "./id";
import { tipDetailConfig } from "./detailConfig";
import normalizeTipPost from "./normalizePost";
import createPolkassemblyLink from "next-common/utils/polkassembly/link";

const { apiPath, detailType, listPath } = tipDetailConfig;

export const tipPostResource = {
  apiPath,
  detailType,
  capabilities: {
    normalizePost: normalizeTipPost,
    getPolkassemblyLink: createPolkassemblyLink(
      "tip",
      (post) => post.hash ?? post.onchainData?.hash,
    ),
    getBreadcrumbs(post, { id } = {}) {
      const hash =
        post?.hash ?? post?.onchainData?.hash ?? getTipHash(id) ?? id;
      return [
        { content: "Treasury" },
        { content: "Tips", path: listPath },
        hash && { content: `#${hashEllipsis(hash)}` },
      ].filter(Boolean);
    },
    getTitle: (post) => getPostTitleText(post?.title) || "--",
    getShareText(post) {
      const hash = post.hash ?? post.onchainData?.hash;
      const index = post.index ?? (hash ? hashEllipsis(hash) : null);
      return getShare2SNStext(
        { title: getPostTitleText(post.title) },
        index != null ? { label: "Tip", index } : null,
      );
    },
  },
};
