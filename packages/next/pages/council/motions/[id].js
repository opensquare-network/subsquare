import MotionDetailPage from "next-common/components/pages/components/motion/detailPage";
import { collectivePallets } from "next-common/context/collective";
import useCouncilPallet from "next-common/hooks/collective/useCouncilPallet";
import { getMotionServerSideProps } from "next-common/services/serverSide/motion";

export default function CouncilMotionPage({ detail }) {
  const pallet = useCouncilPallet();
  return <MotionDetailPage detail={detail} pallet={pallet} />;
}

export const getServerSideProps = getMotionServerSideProps(
  collectivePallets.council,
);
