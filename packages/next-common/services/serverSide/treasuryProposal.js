import { getTreasuryProposalDetailConfig } from "next-common/utils/treasury/proposal/detailConfig";
import { getPostDetailServerSideProps } from "./postDetail";

export function getTreasuryProposalServerSideProps(pallet, fetchExtraProps) {
  return getPostDetailServerSideProps(
    getTreasuryProposalDetailConfig(pallet),
    fetchExtraProps,
  );
}
