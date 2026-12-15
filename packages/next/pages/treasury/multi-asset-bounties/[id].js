import BountyDetailPage from "next-common/components/pages/components/bounty/detailPage";
import MultiAssetBountyDetail from "next-common/components/detail/treasury/multiAssetBounty";
import MultiAssetBountySidebar from "next-common/components/pages/components/multiAssetBounty/sidebar";
import MultiAssetBountiesDetailMultiTabs from "next-common/components/pages/components/tabs/multiAssetBountiesDetailMultiTabs";
import MaybeSimaContent from "next-common/components/detail/maybeSimaContent";
import { getBountyServerSideProps } from "next-common/services/serverSide/bounty";

const pallet = "multiAssetBounties";

export default function MultiAssetBountyPage({ detail }) {
  return (
    <BountyDetailPage
      pallet={pallet}
      detail={detail}
      ActionsProvider={MaybeSimaContent}
    >
      <MultiAssetBountyDetail />
      <MultiAssetBountySidebar />
      <MultiAssetBountiesDetailMultiTabs />
    </BountyDetailPage>
  );
}

export const getServerSideProps = getBountyServerSideProps(pallet);
