import React from "react";
import { NavigationWrapper } from "next-common/components/detail/navigation/navigators";
import Link from "next-common/components/link";
import TriangleRight from "next-common/assets/imgs/icons/arrow-triangle-right.svg";
import { getMotionId } from "next-common/utils/motion";

export default function AnnouncementNavigation({ motion, cid }) {
  if (!cid || !motion) return null;
  const index = motion.motionIndex ?? motion.index;
  if (index == null && (!motion.hash || motion.indexer?.blockHeight == null))
    return null;
  return (
    <NavigationWrapper>
      <div>
        <Link href={`/alliance/motions/${getMotionId(motion)}`}>
          {`Motion #${index ?? motion.hash.slice(0, 6)}`}
        </Link>
      </div>
      <div>
        <TriangleRight />
        {`Announcement ${cid.slice(0, 4)}...`}
      </div>
    </NavigationWrapper>
  );
}
