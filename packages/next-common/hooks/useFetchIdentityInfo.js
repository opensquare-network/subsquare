import { useCallback } from "react";
import { useChain } from "next-common/context/chain";
import {
  EMPTY_IDENTITY,
  fetchRelationshipIdentity,
} from "next-common/services/relationships/identity";
import useIsRelativesApiAvailable from "./useIsRelativesApiAvailable";
import useRelationshipQuery from "./useRelationshipQuery";

export default function useFetchIdentityInfo(address = "") {
  const chain = useChain();
  const enabled = useIsRelativesApiAvailable(address);
  const read = useCallback(
    (account) => fetchRelationshipIdentity(chain, account),
    [chain],
  );
  const { value, loading, failed, error } = useRelationshipQuery(
    read,
    address,
    enabled,
  );

  return {
    data: !enabled && !loading ? EMPTY_IDENTITY : value,
    isLoading: loading,
    failed,
    error,
  };
}
