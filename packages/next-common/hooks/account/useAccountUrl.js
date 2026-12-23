import { isCollectivesChain } from "next-common/utils/chain";
import { CHAIN } from "next-common/utils/constants";

export function getAccountUrl() {
  return isCollectivesChain(CHAIN) ? "/account/deposits" : "/account/votes";
}

export default function useAccountUrl() {
  return getAccountUrl();
}
