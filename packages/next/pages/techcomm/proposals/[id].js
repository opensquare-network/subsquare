import MotionDetailPage from "next-common/components/pages/components/motion/detailPage";
import { collectivePallets } from "next-common/context/collective";
import useTechcommPallet from "next-common/hooks/techcomm/useTechcommPallet";
import { getMotionServerSideProps } from "next-common/services/serverSide/motion";

export default function TechCommMotionPage({ detail }) {
  const pallet = useTechcommPallet();
  return <MotionDetailPage detail={detail} pallet={pallet} />;
}

export const getServerSideProps = getMotionServerSideProps(
  collectivePallets.technicalCommittee,
);
