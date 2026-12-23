import DetailContentBase from "../common/detailBase";
import { useSelector } from "react-redux";
import { isEditingPostSelector } from "next-common/store/reducers/userSlice";
import PostTitle from "next-common/components/detail/common/Title";
import ReferendaPostMeta from "next-common/components/detail/common/openGov/meta";
import ReferendaWhiteListNavigation from "next-common/components/detail/referenda/whitelistNavigation";
import ReferendaReferendumNavigation from "next-common/components/detail/navigation/referendaReferendumNavigation";
import TimeoutCountdown from "next-common/components/detail/referenda/timeoutCountdown";
import PreimageWarning from "next-common/components/detail/referenda/preimageWarning";
import TimeoutGuard from "next-common/components/detail/common/openGov/timeoutGuard";
import ReferendaReferendumTreasurySpendNavigation from "next-common/components/detail/referenda/referendaReferendumTreasurySpendNavigation";
import ReferendaReferendumMultiAssetBountyNavigation from "next-common/components/detail/referenda/referendaReferendumMultiAssetBountyNavigation";
import MaybeSimaDiscussionArticleContent from "next-common/components/maybeSimaDiscussionArticleContent";
import RelatedBountiesNavigation from "next-common/components/detail/navigation/relatedBountiesNavigation";
import { useChainSettings } from "next-common/context/chain";
import { usePageProps } from "next-common/context/page";

export default function ReferendaDetail() {
  const { tracksDetail } = usePageProps();
  const isEditing = useSelector(isEditingPostSelector);
  const {
    modules: {
      treasury: { multiAssetBounties: multiAssetBountiesEnabled } = {},
    } = {},
  } = useChainSettings();

  return (
    <DetailContentBase
      head={
        !isEditing && (
          <>
            <PreimageWarning />
            <TimeoutGuard>
              <TimeoutCountdown />
            </TimeoutGuard>
            <ReferendaWhiteListNavigation />
            <ReferendaReferendumNavigation />
            <ReferendaReferendumTreasurySpendNavigation />
            {multiAssetBountiesEnabled && (
              <ReferendaReferendumMultiAssetBountyNavigation />
            )}
            <RelatedBountiesNavigation />
          </>
        )
      }
      title={<PostTitle />}
      meta={<ReferendaPostMeta trackDetails={tracksDetail} />}
    >
      <MaybeSimaDiscussionArticleContent />
    </DetailContentBase>
  );
}
