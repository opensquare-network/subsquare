import { democracyReferendumConfig } from "next-common/utils/democracy/referendum/detailConfig";
import { getPostDetailServerSideProps } from "./postDetail";

export const getDemocracyReferendumServerSideProps =
  getPostDetailServerSideProps(democracyReferendumConfig);
