import MotionDetailPage from "next-common/components/pages/components/motion/detailPage";
import AstarMotionDetail from "next-common/components/pages/components/motion/astar/astarMotionDetail";
import { collectivePallets } from "next-common/context/collective";
import { getMotionServerSideProps } from "next-common/services/serverSide/motion";

const pallet = collectivePallets.communityCouncil;

export default function CommunityMotionPage({ detail }) {
  return (
    <MotionDetailPage detail={detail} pallet={pallet}>
      <AstarMotionDetail />
    </MotionDetailPage>
  );
}

export const getServerSideProps = getMotionServerSideProps(pallet);
