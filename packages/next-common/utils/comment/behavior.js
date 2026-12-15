import { detailPageCategory } from "next-common/utils/consts/business/category";
import { referendumCommentsByType } from "next-common/utils/referendum/detailConfig";
import { democracyReferendumConfig } from "next-common/utils/democracy/referendum/detailConfig";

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
  [democracyReferendumConfig.detailType]: democracyReferendumConfig.comments,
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
