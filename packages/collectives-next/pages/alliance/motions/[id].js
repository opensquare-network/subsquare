import MotionDetailPage from "next-common/components/pages/components/motion/detailPage";
import { collectivePallets } from "next-common/context/collective";
import OffChainPostActionsProvider from "next-common/noSima/context/postActionsProvider";
import { getMotionServerSideProps } from "next-common/services/serverSide/motion";

const pallet = collectivePallets.allianceMotion;

export default function AllianceMotionPage({ detail }) {
  return (
    <MotionDetailPage
      detail={detail}
      pallet={pallet}
      ActionsProvider={OffChainPostActionsProvider}
    />
  );
}

export const getServerSideProps = getMotionServerSideProps(pallet);
