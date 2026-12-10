import { useCollectivePallet } from "next-common/context/collective";
import { getMotionDetailConfig } from "next-common/utils/motion/detailConfig";

export default function useMotionDetailConfig() {
  return getMotionDetailConfig(useCollectivePallet());
}
