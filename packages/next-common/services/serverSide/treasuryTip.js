import { tipDetailConfig } from "next-common/utils/treasury/tip/detailConfig";
import normalizeTipPost from "next-common/utils/treasury/tip/normalizePost";
import { getTreasuryDetailServerSideProps } from "./treasuryDetail";

export const getTreasuryTipServerSideProps = getTreasuryDetailServerSideProps({
  ...tipDetailConfig,
  normalizePost: normalizeTipPost,
});
