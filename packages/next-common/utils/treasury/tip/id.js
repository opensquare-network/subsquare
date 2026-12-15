import {
  anyOf,
  isBlockHashId,
  isBlockHeightHashId,
  isNumericId,
  isObjectId,
} from "next-common/utils/routeParams";

export const isTipId = anyOf(isBlockHeightHashId, isBlockHashId, isObjectId);

export function getTipHash(id) {
  if (typeof id !== "string") return null;
  if (isBlockHeightHashId(id)) return id.split("_")[1];
  return isBlockHashId(id) ? id : null;
}

export function getTipDetailId(post) {
  const hash = post?.hash ?? post?.onchainData?.hash;
  const height =
    post?.height ??
    post?.indexer?.blockHeight ??
    post?.onchainData?.indexer?.blockHeight;
  if (typeof hash === "string" && isBlockHashId(hash) && isNumericId(height))
    return `${height}_${hash}`;
  return post?._id || getTipHash(hash);
}
