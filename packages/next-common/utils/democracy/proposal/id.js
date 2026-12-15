import {
  isBlockHashId,
  isBlockHeightHashId,
  isNumericId,
  isObjectId,
} from "next-common/utils/routeParams";

export function getPublicProposalIndex(post) {
  return post?.proposalIndex ?? post?.onchainData?.proposalIndex;
}

export function getPublicProposalStorageIndex(id) {
  if (isObjectId(id) || !isNumericId(id)) return null;
  const index = Number(id);
  return Number.isSafeInteger(index) ? index : null;
}

export function getExternalHash(id) {
  if (typeof id !== "string") return null;
  if (isBlockHeightHashId(id)) return id.split("_")[1];
  return isBlockHashId(id) ? id : null;
}

export function getExternalProposalHash(post) {
  return (
    post?.externalProposalHash ??
    post?.proposalHash ??
    post?.onchainData?.proposalHash ??
    post?.onchainData?.hash
  );
}

export function getExternalProposalId(post) {
  const hash = getExternalHash(getExternalProposalHash(post));
  const height =
    post?.indexer?.blockHeight ?? post?.onchainData?.indexer?.blockHeight;
  // The same hash may have been proposed at several different heights.
  if (hash && isNumericId(height)) return `${height}_${hash}`;
  return post?._id ?? hash;
}
