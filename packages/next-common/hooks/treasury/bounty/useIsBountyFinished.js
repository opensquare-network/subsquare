import {
  useOnchainData,
  usePostResource,
  usePostState,
} from "next-common/context/post";

export default function useIsBountyFinished() {
  const state = usePostState();
  const { isFinal } = useOnchainData();
  const { finalStates } = usePostResource().capabilities.bounty;
  return isFinal === true || finalStates.includes(state);
}
