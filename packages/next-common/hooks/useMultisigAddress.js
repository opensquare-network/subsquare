import { fetchMultisigAddress } from "next-common/services/relationships/multisig";
import useRelationshipQuery from "./useRelationshipQuery";
import useIsRelativesApiAvailable from "./useIsRelativesApiAvailable";

export default function useMultisigAddress(address) {
  const enabled = useIsRelativesApiAvailable(address);
  const { value: result = null, ...status } = useRelationshipQuery(
    fetchMultisigAddress,
    address,
    enabled,
  );
  return { result, ...status };
}
