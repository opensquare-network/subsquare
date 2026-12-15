import {
  useOnchainData,
  usePostResource,
  usePostState,
} from "next-common/context/post";

export default function useIsChildBountyFinished() {
  const state = usePostState();

  const { isFinal } = useOnchainData();
  const { finalStates } = usePostResource().capabilities.childBounty;
  return isFinal === true || finalStates.includes(state);
}
