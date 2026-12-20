import { getTreasuryProposalDetailConfig } from "next-common/utils/treasury/proposal/detailConfig";
import { getPostDetailServerSideProps } from "./postDetail";

export function getTreasuryProposalServerSideProps(pallet, fetchRouteProps) {
  return getPostDetailServerSideProps(getTreasuryProposalDetailConfig(pallet), {
    fetchRouteProps,
  });
}
