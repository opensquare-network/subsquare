import { detailPageCategory } from "next-common/utils/consts/business/category";
import {
  anyOf,
  isBlockHeightCidId,
  isObjectId,
} from "next-common/utils/routeParams";

export const announcementConfig = {
  detailType: detailPageCategory.ALLIANCE_ANNOUNCEMENT,
  apiPath: "alliance/announcements",
  listPath: "/alliance/announcements",
  validateId: anyOf(isBlockHeightCidId, isObjectId),
};

export function getAnnouncementCid(post) {
  return post?.cid || post?.onchainData?.cid;
}

export function getAnnouncementId(post) {
  const data = post?.onchainData;
  const height = post?.height ?? data?.height ?? data?.indexer?.blockHeight;
  const cid = getAnnouncementCid(post);
  const id = `${height}_${cid}`;
  if (cid && isBlockHeightCidId(id)) return id;
  return isObjectId(post?._id) ? post._id : null;
}

export function isAnnouncementRemoved(post) {
  const data = post?.onchainData ?? post;
  const state = data?.state;
  return (
    data?.isFinal === true ||
    (state?.state ?? state?.name ?? state) === "Removed" ||
    !!data?.timeline?.some((item) => (item?.method ?? item?.name) === "Removed")
  );
}
