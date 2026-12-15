import { getTreasurySpendDetailConfig } from "next-common/utils/treasury/spend/detailConfig";
import { getTreasuryDetailServerSideProps } from "./treasuryDetail";

export function getTreasurySpendServerSideProps(pallet) {
  return getTreasuryDetailServerSideProps(getTreasurySpendDetailConfig(pallet));
}
