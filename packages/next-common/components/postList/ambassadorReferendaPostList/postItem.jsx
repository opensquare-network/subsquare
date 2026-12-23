import React from "react";
import {
  PostItemBanner,
  PostItemTitle,
  PostItemUser,
  PostItemTime,
  PostItemCommentCount,
  PostItemMalicious,
  PostItemAISummary,
  PostItemTrack,
  PostItemVotesSummaryImpl,
  PostItemLayout,
} from "next-common/components/postList/common";
import { ClosedTag } from "next-common/components/tags/state/styled";
import ElapseIcon from "next-common/components/postList/referendaPostList/elapseIcon";
import ReferendumPostItemTitleValue from "next-common/components/postList/referendaPostList/titleValue";

export default function PostItem({ data, trackDescription }) {
  return (
    <PostItemLayout
      header={
        <>
          <PostItemTitle data={data} href={data?.detailLink} />
          <ReferendumPostItemTitleValue data={data} />
        </>
      }
      metadata={
        <>
          <PostItemUser data={data} />
          <PostItemTrack
            description={trackDescription}
            data={data}
            href={`/ambassador/tracks/${data?.track}`}
          />
          <PostItemTime data={data} elapseIcon={<ElapseIcon motion={data} />} />
          <PostItemCommentCount data={data} />
          <PostItemVotesSummaryImpl data={data} />
          <PostItemMalicious isMalicious={data?.isMalicious} />
          <PostItemAISummary data={data} />
        </>
      }
      status={data.status && <ClosedTag>{data.status}</ClosedTag>}
      banner={<PostItemBanner bannerCid={data?.bannerCid} />}
    />
  );
}
