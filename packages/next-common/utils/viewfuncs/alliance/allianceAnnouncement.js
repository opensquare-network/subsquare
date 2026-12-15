import { getPostLastActivityAt } from "../postUpdatedTime";
import {
  announcementConfig,
  getAnnouncementCid,
  getAnnouncementId,
} from "next-common/utils/alliance/announcement";

export default function normalizeAllianceAnnouncement(item = {}) {
  const { onchainData = {} } = item;
  const id = getAnnouncementId(item);
  return {
    ...item,
    title: item.title || getAnnouncementCid(item),
    address: item.proposer,
    status: onchainData.state?.state ?? "Unknown",
    detailLink: id ? `${announcementConfig.listPath}/${id}` : null,
    time: getPostLastActivityAt(item),
  };
}
