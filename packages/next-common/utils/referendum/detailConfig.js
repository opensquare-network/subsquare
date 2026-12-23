import referendaPallets from "next-common/utils/referendum/pallets";
import createPolkassemblyLink from "next-common/utils/polkassembly/link";
import { detailPageCategory } from "next-common/utils/consts/business/category";

const referendumDetailConfigMap = {
  [referendaPallets.openGov]: {
    apiPath: "gov2/referendums",
    getPolkassemblyLink: createPolkassemblyLink(
      "referenda",
      (post) => post.referendumIndex,
    ),
    getExplorerPaths(post) {
      const index = post?.referendumIndex;
      if (index == null) return null;
      return {
        subscan: `/referenda_v2/${index}`,
        neckwork: `/referendum/opengov/${index}`,
        varaExplorer: `/referenda/${index}`,
      };
    },
    showTranslations: (translations) => !!translations?.referenda,
    detailType: detailPageCategory.GOV2_REFERENDUM,
    section: "referenda",
    shareLabel: "Referendum",
    breadcrumb: {
      listLabel: "Referenda",
      listPath: "/referenda",
      tracksPath: "/referenda/tracks",
      itemLabel: null,
      showTrackId: false,
    },
    comments: {
      mode: "referendum",
      voteTagKind: "openGov",
      showDvTag: true,
      showDownVote: true,
      canSaveDefaultFilter: true,
    },
  },
  [referendaPallets.fellowship]: {
    apiPath: "fellowship/referenda",
    detailType: detailPageCategory.FELLOWSHIP_REFERENDUM,
    section: "fellowship",
    shareLabel: "Fellowship referendum",
    breadcrumb: {
      listLabel: "Fellowship",
      listPath: "/fellowship",
      tracksPath: "/fellowship/tracks",
      itemLabel: "Referendum",
      showTrackId: true,
    },
    comments: {
      mode: "discussion",
      voteTagKind: "fellowship",
      showDvTag: false,
      showDownVote: false,
      canSaveDefaultFilter: false,
    },
  },
  [referendaPallets.ambassador]: {
    apiPath: "ambassador/referenda",
    detailType: detailPageCategory.AMBASSADOR_REFERENDUM,
    section: "ambassador",
    shareLabel: "Ambassador referendum",
    breadcrumb: {
      listLabel: "Ambassador",
      listPath: "/ambassador/referenda",
      tracksPath: "/ambassador/tracks",
      itemLabel: "Referendum",
      showTrackId: true,
    },
    comments: {
      mode: "discussion",
      voteTagKind: null,
      showDvTag: false,
      showDownVote: false,
      canSaveDefaultFilter: false,
    },
  },
};

// Legacy consumers without a post resource use the same rules as the detail pages.
export const referendumCommentsByType = Object.fromEntries(
  Object.values(referendumDetailConfigMap).map(({ detailType, comments }) => [
    detailType,
    comments,
  ]),
);

export function getReferendumDetailConfig(pallet) {
  const config = referendumDetailConfigMap[pallet];
  if (!config) {
    throw new Error(`Unknown referenda pallet: ${pallet}`);
  }

  return config;
}
