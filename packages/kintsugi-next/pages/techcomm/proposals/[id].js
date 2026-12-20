import MotionDetailPage from "next-common/components/pages/components/motion/detailPage";
import { collectivePallets } from "next-common/context/collective";
import useTechcommPallet from "next-common/hooks/techcomm/useTechcommPallet";
import { fetchOverviewSummaryProps } from "next-common/services/serverSide/overviewSummary";
import { getMotionServerSideProps } from "next-common/services/serverSide/motion";
import TechcommMotionDetail from "components/motion/techcommMotionDetail";

export default function TechCommMotionPage({ detail }) {
  const pallet = useTechcommPallet();
  return (
    <MotionDetailPage detail={detail} pallet={pallet} hasSidebar={false}>
      <TechcommMotionDetail />
    </MotionDetailPage>
  );
}

export const getServerSideProps = getMotionServerSideProps(
  collectivePallets.technicalCommittee,
  fetchOverviewSummaryProps,
);
