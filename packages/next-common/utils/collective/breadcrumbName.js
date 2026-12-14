import { isNil } from "lodash-es";
import hashEllipsis from "../hashEllipsis";

export default function getMotionBreadcrumbName(id, motion = {}) {
  if (!isNil(motion?.motionIndex)) {
    return motion.motionIndex;
  }

  if (motion?.hash) {
    return hashEllipsis(motion?.hash);
  }

  if (/^[0-9]+$/.test(id)) {
    return id;
  }

  const hash = id?.split("_").pop();
  return hashEllipsis(hash);
}
