import { detailPageCategory } from "next-common/utils/consts/business/category";
import { democracyReferendumBaseUrl } from "next-common/utils/postBaseUrl";
import { anyOf, isNumericId, isObjectId } from "next-common/utils/routeParams";

export const democracyReferendumConfig = {
  detailType: detailPageCategory.DEMOCRACY_REFERENDUM,
  apiPath: "democracy/referendums",
  votesPath: "democracy/referenda",
  listPath: democracyReferendumBaseUrl,
  validateId: isNumericId,
  comments: { mode: "referendum", voteTagKind: "democracy" },
};

export const kintsugiReferendumConfig = {
  ...democracyReferendumConfig,
  validateId: anyOf(isNumericId, isObjectId),
};

export function getDemocracyReferendumIndex(post) {
  return post?.referendumIndex ?? post?.onchainData?.referendumIndex;
}
