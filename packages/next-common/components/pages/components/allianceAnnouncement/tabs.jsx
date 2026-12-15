import React, { useMemo } from "react";
import IpfsCidWithLink from "next-common/components/alliance/ipfsCidWithLink";
import { createMotionTimelineData } from "next-common/utils/pages/timeline/motion";
import formatTime from "next-common/utils/viewfuncs/formatDate";
import sortTimeline from "next-common/utils/timeline/sort";
import { announcementConfig } from "next-common/utils/alliance/announcement";
import PostDetailTabs from "../tabs/postDetailTabs";

function getMotionRows(motion) {
  if (!motion?.timeline?.length) return [];
  const timeline = motion.timeline.filter(
    (item) =>
      item?.indexer &&
      (item.method !== "Proposed" ||
        (motion.indexer && motion.hash && motion.proposal)) &&
      (item.method !== "Voted" || item.args),
  );
  return createMotionTimelineData(
    { ...motion, timeline },
    true,
    "/alliance/motions",
  );
}

export default function AnnouncementTabs({ cid, motion, timeline }) {
  const rows = useMemo(() => {
    const events = (timeline ?? [])
      .filter((item) => item?.indexer)
      .map((item) => {
        const value = item.method ?? item.name;
        const eventCid = item.args?.cid ?? cid;
        return {
          indexer: item.indexer,
          time: formatTime(item.indexer.blockTime),
          status: { value, type: announcementConfig.detailType },
          data: eventCid
            ? { ...item.args, cid: <IpfsCidWithLink cid={eventCid} /> }
            : item.args,
        };
      });
    return sortTimeline([...getMotionRows(motion), ...events]);
  }, [cid, motion, timeline]);
  return <PostDetailTabs timelineData={rows} indent={false} />;
}
