import { useChainSettings } from "next-common/context/chain";
import useMyJudgementRequest from "./useMyJudgementRequest";

export default function useHasActiveJudgementRequest() {
  const { hasIdentityVerification } = useChainSettings();
  const { value } = useMyJudgementRequest(!!hasIdentityVerification);
  return !!value;
}
