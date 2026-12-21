import { useMemo } from "react";
import useRelationshipQuery from "./useRelationshipQuery";
import {
  fetchDelegated,
  fetchDelegators,
} from "next-common/services/relationships/delegations";

function useDelegations(address, read) {
  const { value, loading, failed, error } = useRelationshipQuery(read, address);
  return useMemo(
    () => ({ result: value ?? [], loading, failed, error }),
    [value, loading, failed, error],
  );
}

export default function useDelegated(address) {
  return useDelegations(address, fetchDelegated);
}

export function useDelegators(address) {
  return useDelegations(address, fetchDelegators);
}
