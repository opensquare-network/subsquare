import React from "react";
import { useSelector } from "react-redux";
import { usePost } from "next-common/context/post";
import { isEditingPostSelector } from "next-common/store/reducers/userSlice";
import DetailContentBase from "next-common/components/detail/common/detailBase";
import { CountDownWrapper } from "next-common/components/detail/common/styled";
import PostTitle from "next-common/components/detail/common/Title";
import PostMeta from "next-common/components/detail/container/Meta";
import MaybeSimaDiscussionArticleContent from "next-common/components/maybeSimaDiscussionArticleContent";
import MotionEnd from "next-common/components/motionEnd";
import useChainOrScanHeight from "next-common/hooks/height";
import useShowMotionEnd from "next-common/components/pages/components/motion/useShowMotionEnd";
import { MotionTabs } from "next-common/components/pages/components/motion/detailTabs";
import { createMotionTimelineData } from "utils/timeline/motion";
import TechCommNavigation from "./techCommNavigation";
import getTechCommBusiness from "./business";

export default function TechcommMotionDetail() {
  const motion = usePost();
  const data = motion.onchainData;
  const editing = useSelector(isEditingPostSelector);
  const height = useChainOrScanHeight();
  const showEnd = useShowMotionEnd(data) && height <= data.voting?.end;
  return (
    <div className="flex flex-col gap-y-12">
      <DetailContentBase
        head={
          <>
            <TechCommNavigation motion={motion} />
            {showEnd && (
              <CountDownWrapper>
                <MotionEnd type="full" motion={data} />
              </CountDownWrapper>
            )}
          </>
        }
        title={<PostTitle />}
        meta={<PostMeta />}
      >
        <MaybeSimaDiscussionArticleContent />
      </DetailContentBase>
      {!editing && (
        <MotionTabs
          business={getTechCommBusiness(motion)}
          createTimeline={createMotionTimelineData}
          timelineCount={data.timeline?.length}
        />
      )}
    </div>
  );
}
