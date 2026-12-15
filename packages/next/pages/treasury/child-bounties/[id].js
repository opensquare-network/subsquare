import ChildBountyDetailPage from "next-common/components/pages/components/childBounty/detailPage";
import ChildBountyDetail from "next-common/components/detail/treasury/childBounty";
import ChildBountySidebar from "next-common/components/pages/components/childBounty/sidebar";
import TreasuryChildBountiesDetailMultiTabs from "next-common/components/pages/components/tabs/treasuryChildBountiesDetailMultiTabs";
import BountyActionsProvider from "next-common/components/pages/components/bounty/actionsProvider";
import { PapiProvider } from "next-common/context/papi";
import { getChildBountyServerSideProps } from "next-common/services/serverSide/childBounty";

const pallet = "childBounties";

export default function ChildBountyPage({ detail }) {
  return (
    <ChildBountyDetailPage
      pallet={pallet}
      detail={detail}
      ActionsProvider={BountyActionsProvider}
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
