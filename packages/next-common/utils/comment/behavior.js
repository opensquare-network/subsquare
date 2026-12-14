import { detailPageCategory } from "next-common/utils/consts/business/category";
import { referendumCommentsByType } from "next-common/utils/referendum/detailConfig";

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
  ...referendumCommentsByType,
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
  return {
    ...defaultBehavior,
    detailType,
    ...legacyBehaviorMap[detailType],
    ...resourceComments,
  };
}
