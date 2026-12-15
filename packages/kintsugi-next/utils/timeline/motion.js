import { createMotionTimelineData as createRows } from "next-common/utils/pages/timeline/motion";
import { detailPageCategory } from "next-common/utils/consts/business/category";

export function createMotionTimelineData(motion) {
  const labels = {
    Proposed: `Motion #${motion.index}`,
    propose: "Proposed",
    FastTrack: "FastTracked",
  };
  return createRows(motion).map((row) => ({
    ...row,
    status: {
      ...row.status,
      value: labels[row.method] ?? row.status.value,
      type: detailPageCategory.TECH_COMM_MOTION,
    },
  }));
}
