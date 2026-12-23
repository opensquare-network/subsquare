import React from "react";
import BountyDetailPage from "next-common/components/pages/components/bounty/detailPage";
import BountyDetail from "next-common/components/detail/treasury/bounty";
import { ArticleMenuProvider } from "next-common/components/articleMoreMenu/slot";
import TreasuryBountyArticleMoreMenu from "next-common/components/articleMoreMenu/treasuryBountyArticleMoreMenu";
import BountySidebar from "next-common/components/pages/components/bounty/sidebar";
import TreasuryBountiesDetailMultiTabs from "next-common/components/pages/components/tabs/treasuryBountiesDetailMultiTabs";
import Appendants from "next-common/components/appendants/bounty";
import { BountyAppendantsProvider } from "next-common/context/bountyAppendants";
import OffChainPostActionsProvider from "next-common/noSima/context/postActionsProvider";
import { getBountyServerSideProps } from "next-common/services/serverSide/bounty";

const pallet = "bounties";

export default function BountyPage({ detail }) {
  return (
    <BountyDetailPage
      pallet={pallet}
      detail={detail}
      ActionsProvider={OffChainPostActionsProvider}
    >
      <BountyAppendantsProvider>
        <ArticleMenuProvider value={TreasuryBountyArticleMoreMenu}>
          <BountyDetail />
        </ArticleMenuProvider>
        <Appendants />
      </BountyAppendantsProvider>
      <BountySidebar />
      <TreasuryBountiesDetailMultiTabs />
    </BountyDetailPage>
  );
}

export const getServerSideProps = getBountyServerSideProps(pallet);
