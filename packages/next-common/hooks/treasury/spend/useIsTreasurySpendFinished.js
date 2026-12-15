import { useOnchainData, usePostState } from "next-common/context/post";

export default function useIsTreasurySpendFinished() {
  const state = usePostState();
  const { isFinal } = useOnchainData();
  // Older paid spends can remain unprocessed indefinitely.
  return isFinal === true || ["Paid", "Processed", "Voided"].includes(state);
}
