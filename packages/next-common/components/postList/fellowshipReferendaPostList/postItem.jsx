import React, { useMemo } from "react";
import {
  PostItemBanner,
  PostItemTrack,
  PostItemUser,
  PostItemTime,
  PostItemCommentCount,
  PostItemMalicious,
  PostItemAISummary,
  PostItemTitle,
  PostItemLabel,
  PostItemLayout,
} from "next-common/components/postList/common";
import { Gov2ReferendaTag } from "next-common/components/tags/state/gov2";
import { getGov2ReferendumStateArgs } from "next-common/utils/gov2/result";
import { gov2State, gov2VotingStates } from "next-common/utils/consts/state";
import FellowshipPreparingCountdown from "next-common/components/fellowship/referenda/preparingCountdown";
import DecisionCountdown from "next-common/components/gov2/postList/decisionCountdown";
import ConfirmCountdown from "next-common/components/gov2/postList/confirmCountdown";
import { EnactmentErrorIndicator } from "next-common/components/gov2/referendum/enactmentErrorWarning";
import ReferendumPostItemTitleValue from "next-common/components/postList/referendaPostList/titleValue";
import PostItemVotesSummary from "./postItemVotesSummary";

export default function PostItem({ data, trackDescription }) {
  const elapseIcon = useMemo(() => {
    if (data?.status === gov2State.Preparing) {
      return <FellowshipPreparingCountdown detail={data} />;
    }

    if (data?.status === gov2State.Deciding) {
      return <DecisionCountdown detail={data} />;
    }

    if (data?.status === gov2State.Confirming) {
      return <ConfirmCountdown detail={data} />;
    }
  }, [data]);

  const stateArgs = useMemo(() => {
    return getGov2ReferendumStateArgs(data?.onchainData?.state);
  }, [data?.onchainData?.state]);

  if (!data) {
    return null;
  }

  return (
    <PostItemLayout
      header={
        <>
          <PostItemTitle data={data} href={data?.detailLink} />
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
            href={`/fellowship/tracks/${data.track}`}
          />
          <PostItemTime data={data} elapseIcon={elapseIcon} />
          <PostItemCommentCount data={data} />
          <PostItemVotesSummary data={data} />
          <PostItemLabel labels={data?.labels} />
          <PostItemMalicious isMalicious={data?.isMalicious} />
          <PostItemAISummary data={data} />
          <EnactmentErrorIndicator data={data} />
        </>
      }
      status={<Gov2ReferendaTag state={data.status} args={stateArgs} />}
      banner={<PostItemBanner bannerCid={data?.bannerCid} />}
    />
  );
}
