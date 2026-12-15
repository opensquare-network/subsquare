import BountyDetailPage from "next-common/components/pages/components/bounty/detailPage";
import BountyDetail from "next-common/components/detail/treasury/bounty";
import BountySidebar from "next-common/components/pages/components/bounty/sidebar";
import TreasuryBountiesDetailMultiTabs from "next-common/components/pages/components/tabs/treasuryBountiesDetailMultiTabs";
import Appendants from "next-common/components/appendants/bounty";
import { BountyAppendantsProvider } from "next-common/context/bountyAppendants";
import { OffChainArticleActionsProvider } from "next-common/noSima/context/articleActionsProvider";
import { OffChainCommentActionsProvider } from "next-common/noSima/context/commentActionsProvider";
import { getBountyServerSideProps } from "next-common/services/serverSide/bounty";

const pallet = "bounties";

function BountyActionsProvider({ children }) {
  return (
    <OffChainArticleActionsProvider>
      <OffChainCommentActionsProvider>
        {children}
      </OffChainCommentActionsProvider>
    </OffChainArticleActionsProvider>
  );
}

export default function BountyPage({ detail }) {
  return (
    <BountyDetailPage
      pallet={pallet}
      detail={detail}
      ActionsProvider={BountyActionsProvider}
    >
      <BountyAppendantsProvider>
        <BountyDetail />
        <Appendants />
      </BountyAppendantsProvider>
      <BountySidebar />
      <TreasuryBountiesDetailMultiTabs />
    </BountyDetailPage>
  );
}

export const getServerSideProps = getBountyServerSideProps(pallet);
