import { fetchIsPureProxy } from "next-common/services/relationships/proxies";
import useRelationshipQuery from "./useRelationshipQuery";
import useIsRelativesApiAvailable from "./useIsRelativesApiAvailable";

export default function useIsPureProxy(address) {
  const enabled = useIsRelativesApiAvailable(address);
  const { value: isPure = false, ...status } = useRelationshipQuery(
    fetchIsPureProxy,
    address,
    enabled,
  );
  return { isPure, ...status };
}
