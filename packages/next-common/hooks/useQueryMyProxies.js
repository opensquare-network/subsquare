import { fetchProxiesByDelegatee } from "next-common/services/relationships/proxies";
import useRelationshipQuery from "./useRelationshipQuery";

export default function useQueryMyProxied(address) {
  const { value, ...status } = useRelationshipQuery(
    fetchProxiesByDelegatee,
    address,
    !!address,
  );
  return { proxies: value ?? [], ...status };
}
