import { fetchMultisigAddress } from "next-common/services/relationships/multisig";
import useRelationshipQuery from "./useRelationshipQuery";
import useIsRelativesApiAvailable from "./useIsRelativesApiAvailable";
import { gql } from "@apollo/client";
import { useMultisigQuery } from "next-common/hooks/apollo";
import { useEffect, useState } from "react";

const GET_MULTISIG_ADDRESS = gql`
  query GetMultisigAddress($account: String!) {
    multisigAddress(account: $account) {
      signatories
      threshold
    }
  }
`;

export function useMultisigAddressFromGraphql(address) {
  const [result, setResult] = useState(null);
  const { data, loading } = useMultisigQuery(GET_MULTISIG_ADDRESS, {
    variables: {
      account: address,
    },
  });

  useEffect(() => {
    if (loading || !address) {
      return;
    }

    const { multisigAddress } = data || {};
    setResult(multisigAddress);
  }, [address, data, loading]);

  return {
    result,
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
