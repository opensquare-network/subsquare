import MotionElapse from "next-common/components/motionElapse";
import { CollectiveTag } from "next-common/components/tags/state/collective";
import { getMotionStateArgs } from "next-common/utils/collective/result";
import {
  PostItemAISummary,
  PostItemBanner,
  PostItemCommentCount,
  PostItemDemocracyTag,
  PostItemLabel,
  PostItemLayout,
  PostItemMalicious,
  PostItemTime,
  PostItemTitle,
  PostItemProposalMethod,
  PostItemTreasuryTag,
  PostItemUser,
} from "next-common/components/postList/common";

export default function AllianceMotionPostItem({ data }) {
  if (!data) {
    return null;
  }

  return (
    <PostItemLayout
      header={
        <>
          <PostItemTitle data={data} href={data.detailLink} />
          <PostItemProposalMethod
            method={data?.onchainData?.proposal?.method}
          />
        </>
      }
      metadata={
        <>
          <PostItemUser data={data} />
          <PostItemTreasuryTag isTreasury={data.isTreasury} />
          <PostItemDemocracyTag isDemocracy={data.isDemocracy} />
          <PostItemTime
            data={data}
            elapseIcon={<MotionElapse motion={data.onchainData} />}
          />
          <PostItemCommentCount data={data} />
          <PostItemLabel labels={data.labels} />
          <PostItemMalicious isMalicious={data.isMalicious} />
          <PostItemAISummary data={data} />
        </>
      }
      status={
        <CollectiveTag state={data.status} args={getMotionStateArgs(data)} />
      }
      banner={<PostItemBanner bannerCid={data.bannerCid} />}
    />
  );
}
