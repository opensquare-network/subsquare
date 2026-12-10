import IpfsLink from "next-common/components/alliance/ipfsLink";
import AnnouncementTag from "next-common/components/tags/state/announcement";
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
  PostItemTitleValue,
  PostItemTreasuryTag,
  PostItemUser,
} from "next-common/components/postList/common";

export default function AllianceAnnouncementPostItem({ data }) {
  if (!data) {
    return null;
  }

  return (
    <PostItemLayout
      header={
        <>
          <PostItemTitle data={data} href={data.detailLink} />
          <PostItemTitleValue data={data} />
        </>
      }
      metadata={
        <>
          <PostItemUser data={data} />
          <PostItemTreasuryTag isTreasury={data.isTreasury} />
          <PostItemDemocracyTag isDemocracy={data.isDemocracy} />
          <PostItemTime data={data} />
          <PostItemCommentCount data={data} />
          <IpfsLink cid={data.cid} />
          <PostItemLabel labels={data.labels} />
          <PostItemMalicious isMalicious={data.isMalicious} />
          <PostItemAISummary data={data} />
        </>
      }
      status={<AnnouncementTag state={data.status} />}
      banner={<PostItemBanner bannerCid={data.bannerCid} />}
    />
  );
}
