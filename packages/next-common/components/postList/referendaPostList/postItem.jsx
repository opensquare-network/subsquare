import React, { useMemo } from "react";
import {
  PostItemAISummary,
  PostItemBanner,
  PostItemCommentCount,
  PostItemLabel,
  PostItemLayout,
  PostItemMalicious,
  PostItemParentIndex,
  PostItemTime,
  PostItemTitle,
  PostItemTrack,
  PostItemUser,
  PostItemVotesSummaryImpl,
} from "../common";
import ElapseIcon from "./elapseIcon";
import { Gov2ReferendaTag } from "next-common/components/tags/state/gov2";
import { getGov2ReferendumStateArgs } from "next-common/utils/gov2/result";
import PostListMyReferendaVoteMark from "next-common/components/postList/myVoteMark/referenda";
import Flex from "next-common/components/styled/flex";
import { gov2VotingStates } from "next-common/utils/consts/state";
import { EnactmentErrorIndicator } from "next-common/components/gov2/referendum/enactmentErrorWarning";
import ReferendumPostItemTitleValue from "./titleValue";

export default function PostItem({ data, trackDescription }) {
  let stateArgs = useMemo(
    () => getGov2ReferendumStateArgs(data?.onchainData?.state),
    [data?.onchainData?.state],
  );

  if (!data) {
    return null;
  }

  return (
    <PostItemLayout
      header={
        <>
          {/* A click sharing a timed-out Pages Router prefetch can hang. */}
          <PostItemTitle data={data} href={data.detailLink} prefetch={false} />
          <ReferendumPostItemTitleValue
            data={data}
            showFaitPrice={gov2VotingStates.includes(data.status)}
          />
        </>
      }
      metadata={
        <>
          <PostItemUser data={data} />
          <PostItemTrack
            description={trackDescription}
            data={data}
            href={`/referenda/tracks/${data.track}`}
          />
          <PostItemTime data={data} elapseIcon={<ElapseIcon data={data} />} />
          <PostItemCommentCount data={data} />
          <PostItemVotesSummaryImpl data={data} />
          <PostItemParentIndex parentIndex={data?.parentIndex} />
          <PostItemLabel labels={data?.labels} />
          <PostItemMalicious isMalicious={data?.isMalicious} />
          <PostItemAISummary data={data} />
          <EnactmentErrorIndicator data={data} />
        </>
      }
      status={
        <Flex className="gap-x-2">
          <PostListMyReferendaVoteMark data={data} />
          <Gov2ReferendaTag state={data.status} args={stateArgs} />
        </Flex>
      }
      banner={<PostItemBanner bannerCid={data?.bannerCid} />}
    />
  );
}
