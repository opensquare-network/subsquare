import { democracyReferendumBaseUrl } from "next-common/utils/postBaseUrl";
import { isNumericId } from "next-common/utils/routeParams";

export const democracyReferendumConfig = {
  apiPath: "democracy/referendums",
  votesPath: "democracy/referenda",
  listPath: democracyReferendumBaseUrl,
  validateId: isNumericId,
  comments: { mode: "referendum", voteTagKind: "democracy" },
};

export function getDemocracyReferendumIndex(post) {
  return post?.referendumIndex ?? post?.onchainData?.referendumIndex;
}
