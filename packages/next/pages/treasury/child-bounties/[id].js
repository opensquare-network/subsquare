import ChildBountyDetailPage from "next-common/components/pages/components/childBounty/detailPage";
import ChildBountyDetail from "next-common/components/detail/treasury/childBounty";
import ChildBountySidebar from "next-common/components/pages/components/childBounty/sidebar";
import TreasuryChildBountiesDetailMultiTabs from "next-common/components/pages/components/tabs/treasuryChildBountiesDetailMultiTabs";
import OffChainPostActionsProvider from "next-common/noSima/context/postActionsProvider";
import { PapiProvider } from "next-common/context/papi";
import { getChildBountyServerSideProps } from "next-common/services/serverSide/childBounty";

const pallet = "childBounties";

export default function ChildBountyPage({ detail }) {
  return (
    <ChildBountyDetailPage
      pallet={pallet}
      detail={detail}
      ActionsProvider={OffChainPostActionsProvider}
    >
      <PapiProvider>
        <ChildBountyDetail />
        <ChildBountySidebar />
        <TreasuryChildBountiesDetailMultiTabs />
      </PapiProvider>
    </ChildBountyDetailPage>
  );
}

export const getServerSideProps = getChildBountyServerSideProps(pallet);
