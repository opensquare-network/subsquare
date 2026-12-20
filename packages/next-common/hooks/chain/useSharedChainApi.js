import { acquireChainApi } from "next-common/services/chain/sharedChainApi";
import useSharedConnection from "./useSharedConnection";

export default function useSharedChainApi(endpoints, target) {
  const { value, error } = useSharedConnection(
    acquireChainApi,
    target,
    endpoints,
  );
  return { api: value, error };
}
