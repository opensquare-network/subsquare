import { detailPageCategory } from "next-common/utils/consts/business/category";

const defaultBehavior = Object.freeze({
  canSaveDefaultFilter: false,
  detailType: null,
  directPostType: null,
  isPolkassemblyDiscussion: false,
  isUniversal: true,
  mode: "discussion",
  shouldUsePostDataSourceForSima: false,
  showDownVote: false,
  showDvTag: false,
  voteTagKind: null,
});

const legacyBehaviorMap = {
  [detailPageCategory.GOV2_REFERENDUM]: {
    canSaveDefaultFilter: true,
    mode: "referendum",
    showDownVote: true,
    showDvTag: true,
    voteTagKind: "openGov",
  },
  [detailPageCategory.FELLOWSHIP_REFERENDUM]: {
    voteTagKind: "fellowship",
  },
  [detailPageCategory.AMBASSADOR_REFERENDUM]: {},
  [detailPageCategory.DEMOCRACY_REFERENDUM]: {
    mode: "referendum",
    voteTagKind: "democracy",
  },
  [detailPageCategory.POST]: {
    directPostType: "post",
    isUniversal: false,
    shouldUsePostDataSourceForSima: true,
  },
  [detailPageCategory.PA_POST]: {
    isPolkassemblyDiscussion: true,
    isUniversal: false,
  },
  [detailPageCategory.FELLOWSHIP_APPLICATION]: {
    directPostType: "fellowshipApplication",
  },
};

export function getCommentBehavior(detailType, resourceComments) {
  const legacyBehavior = legacyBehaviorMap[detailType] || {};
  const resourceBehavior = resourceComments || {};

  return {
    ...defaultBehavior,
    detailType,
    ...legacyBehavior,
    ...resourceBehavior,
  };
}
