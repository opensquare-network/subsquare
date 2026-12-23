import { CollectiveTag } from "next-common/components/tags/state/collective";
import { getMotionStateArgs } from "next-common/utils/collective/result";
import { getStatusColumn } from "next-common/components/postList/columns/status";

export default function getMotionStatusColumn() {
  return getStatusColumn(({ status, onchainData, state }) => {
    if (!status) return null;
    // The indexed post can flatten an execution result to just "Executed".
    const args = getMotionStateArgs(
      onchainData?.state ?? state,
      onchainData?.timeline,
    );
    return <CollectiveTag state={status} args={args} />;
  });
}
