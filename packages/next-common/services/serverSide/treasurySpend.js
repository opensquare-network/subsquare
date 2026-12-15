import { getTreasurySpendDetailConfig } from "next-common/utils/treasury/spend/detailConfig";
import { getPostDetailServerSideProps } from "./postDetail";

export function getTreasurySpendServerSideProps(pallet) {
  return getPostDetailServerSideProps(getTreasurySpendDetailConfig(pallet));
}
