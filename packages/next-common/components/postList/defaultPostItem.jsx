import { ClosedTag } from "next-common/components/tags/state/styled";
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
} from "./common";

export default function DefaultPostItem({ data }) {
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
          <PostItemLabel labels={data.labels} />
          <PostItemMalicious isMalicious={data.isMalicious} />
          <PostItemAISummary data={data} />
        </>
      }
      status={data.status && <ClosedTag>{data.status}</ClosedTag>}
      banner={<PostItemBanner bannerCid={data.bannerCid} />}
    />
  );
}
