import TreasuryAwardCountDown from "next-common/components/detail/treasury/proposal/awardCountDown";
import TreasuryProposalNavigation from "next-common/components/detail/navigation/treasuryProposalNavigation";
import DetailContentBase from "../../common/detailBase";
import PostTitle from "../../common/Title";
import TreasuryProposalPostMeta from "./meta";
import MaybeSimaDiscussionArticleContent from "next-common/components/maybeSimaDiscussionArticleContent";

export default function TreasuryProposalDetail() {
  return (
    <DetailContentBase
      head={
        <>
          <TreasuryAwardCountDown />
          <TreasuryProposalNavigation />
        </>
      }
      title={<PostTitle />}
      meta={<TreasuryProposalPostMeta />}
    >
      <MaybeSimaDiscussionArticleContent />
    </DetailContentBase>
  );
}
