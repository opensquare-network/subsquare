import { fetchAllProxies } from "next-common/services/relationships/proxies";
import useRelationshipQuery from "./useRelationshipQuery";

const EMPTY_PROXIES = [];

export default function useAllServerProxies() {
  const { value, ...status } = useRelationshipQuery(fetchAllProxies);
  return { proxies: value ?? EMPTY_PROXIES, ...status };
}
