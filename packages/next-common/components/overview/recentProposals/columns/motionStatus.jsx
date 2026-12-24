import { CollectiveTag } from "next-common/components/tags/state/collective";
import { getMotionStateArgs } from "next-common/utils/collective/result";
import { getStatusColumn } from "next-common/components/postList/columns/status";

export default function getMotionStatusColumn() {
  return getStatusColumn((data) => {
    if (!data.status) return null;
    return (
      <CollectiveTag state={data.status} args={getMotionStateArgs(data)} />
    );
  });
}
