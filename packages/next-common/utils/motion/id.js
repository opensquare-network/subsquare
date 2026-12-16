import {
  anyOf,
  isBlockHashId,
  isBlockHeightHashId,
  isNumericId,
  isObjectId,
} from "next-common/utils/routeParams";

export const isMotionId = anyOf(
  isNumericId,
  isBlockHeightHashId,
  isBlockHashId,
  isObjectId,
);

export function getMotionDetailId(post) {
  const data = post?.onchainData;
  const height =
    post?.height ?? data?.indexer?.blockHeight ?? post?.indexer?.blockHeight;
  const hash = post?.hash ?? data?.hash;
  // A rejected call can be proposed again with the same hash.
  if (isNumericId(height) && isBlockHashId(hash)) return `${height}_${hash}`;
  if (isObjectId(post?._id)) return post._id;
  const index = post?.motionIndex ?? data?.index;
  if (isNumericId(index)) return String(index);
  return isBlockHashId(hash) ? hash : null;
}
