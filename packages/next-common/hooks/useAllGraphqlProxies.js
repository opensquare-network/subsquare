import { queryAllProxies } from "next-common/services/gql/proxy";
import useRelationshipQuery from "./useRelationshipQuery";

export default function useAllGraphqlProxies() {
  const {
    value: proxies,
    loading,
    failed,
  } = useRelationshipQuery(queryAllProxies);
  return { loading, proxies, failed };
}
