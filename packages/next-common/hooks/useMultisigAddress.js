import { fetchMultisigAddress } from "next-common/services/relationships/multisig";
import useRelationshipQuery from "./useRelationshipQuery";
import useIsRelativesApiAvailable from "./useIsRelativesApiAvailable";
import { gql } from "@apollo/client";
import { useMultisigQuery } from "next-common/hooks/apollo";

const GET_MULTISIG_ADDRESS = gql`
  query GetMultisigAddress($account: String!) {
    multisigAddress(account: $account) {
      signatories
      threshold
    }
  }
`;

export function useMultisigAddressFromGraphql(address) {
  const { data, loading, error } = useMultisigQuery(GET_MULTISIG_ADDRESS, {
    variables: { account: address },
    skip: !address,
  });

  return {
    result: !address || loading || error ? null : data?.multisigAddress ?? null,
    loading,
  };
}

export default function useMultisigAddress(address) {
  const enabled = useIsRelativesApiAvailable(address);
  const { value: result = null, ...status } = useRelationshipQuery(
    fetchMultisigAddress,
    address,
    enabled,
  );
  return { result, ...status };
}
