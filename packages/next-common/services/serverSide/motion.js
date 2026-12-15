import { getMotionDetailConfig } from "next-common/utils/motion/detailConfig";
import { isMotionId } from "next-common/utils/motion/id";
import { getPostDetailServerSideProps } from "./postDetail";

export function getMotionServerSideProps(pallet, fetchExtraProps) {
  const { apiPath } = getMotionDetailConfig(pallet);
  return getPostDetailServerSideProps(
    { apiPath, validateId: isMotionId },
    fetchExtraProps,
  );
}
