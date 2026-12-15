import ChildBountyDetailPage from "next-common/components/pages/components/childBounty/detailPage";
import MultiAssetChildBountyDetail from "next-common/components/detail/treasury/multiAssetChildBounty";
import MultiAssetChildBountySidebar from "next-common/components/pages/components/multiAssetChildBounty/sidebar";
import MultiAssetChildBountiesDetailMultiTabs from "next-common/components/pages/components/tabs/multiAssetChildBountiesDetailMultiTabs";
import MaybeSimaContent from "next-common/components/detail/maybeSimaContent";
import { getChildBountyServerSideProps } from "next-common/services/serverSide/childBounty";

const pallet = "multiAssetBounties";

export default function MultiAssetChildBountyPage({ detail }) {
  return (
    <ChildBountyDetailPage
      pallet={pallet}
      detail={detail}
      ActionsProvider={MaybeSimaContent}
    >
      <MultiAssetChildBountyDetail />
      <MultiAssetChildBountySidebar />
      <MultiAssetChildBountiesDetailMultiTabs />
    </ChildBountyDetailPage>
  );
}

export const getServerSideProps = getChildBountyServerSideProps(pallet);
