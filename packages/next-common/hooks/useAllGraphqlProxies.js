import { useAsync } from "react-use";
import { queryAllProxies } from "next-common/services/gql/proxy";

export default function useAllGraphqlProxies() {
  const { value: proxies, loading } = useAsync(queryAllProxies, []);

  return {
    loading,
    proxies,
  };
}
