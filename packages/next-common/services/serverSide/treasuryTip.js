import { tipDetailConfig } from "next-common/utils/treasury/tip/detailConfig";
import normalizeTipPost from "next-common/utils/treasury/tip/normalizePost";
import { getPostDetailServerSideProps } from "./postDetail";

export const getTreasuryTipServerSideProps = getPostDetailServerSideProps({
  ...tipDetailConfig,
  normalizePost: normalizeTipPost,
});
