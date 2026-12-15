import React from "react";
import DetailContentBase from "next-common/components/detail/common/detailBase";
import ReferendumVoteEndCountDown from "next-common/components/democracy/referendum/voteEndCountDown";
import PostTitle from "next-common/components/detail/common/Title";
import DemocracyReferendumMeta from "next-common/components/detail/Democracy/referendum/meta";
import ExecutionCountdown from "next-common/components/detail/Democracy/referendum/executionCountdown";
import useDemocracyReferendum from "next-common/context/democracy/referenda/status";
import DemocracyPreimageWarning from "next-common/components/detail/Democracy/referendum/preimageWraning";
import MaybeSimaDiscussionArticleContent from "next-common/components/maybeSimaDiscussionArticleContent";

export default function DemocracyReferendaDetail({ navigation, kintsugi }) {
  const { voteFinished } = useDemocracyReferendum();

  return (
    <DetailContentBase
      head={
        <>
          {!voteFinished && <DemocracyPreimageWarning />}
          {!kintsugi && <ExecutionCountdown />}
          {!voteFinished && <ReferendumVoteEndCountDown />}
          {navigation}
        </>
      }
      title={<PostTitle />}
      meta={<DemocracyReferendumMeta />}
    >
      <MaybeSimaDiscussionArticleContent />
    </DetailContentBase>
  );
}
