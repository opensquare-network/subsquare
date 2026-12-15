import { getTreasuryProposalDetailConfig } from "next-common/utils/treasury/proposal/detailConfig";
import { getTreasuryDetailServerSideProps } from "./treasuryDetail";

export function getTreasuryProposalServerSideProps(pallet, fetchExtraProps) {
  return getTreasuryDetailServerSideProps(
    getTreasuryProposalDetailConfig(pallet),
    fetchExtraProps,
  );
}
