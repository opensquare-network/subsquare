import { fetchSignatoryMultisigs } from "next-common/services/relationships/multisig";
import useRelationshipQuery from "./useRelationshipQuery";
import useIsRelativesApiAvailable from "./useIsRelativesApiAvailable";

export default function useSignatoryMultisig(address) {
  const enabled = useIsRelativesApiAvailable(address);
  const { value: result = null, ...status } = useRelationshipQuery(
    fetchSignatoryMultisigs,
    address,
    enabled,
  );
  return { result, ...status };
}
