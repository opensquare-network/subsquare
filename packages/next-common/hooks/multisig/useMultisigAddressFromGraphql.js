import { gql } from "@apollo/client";
import { useMultisigQuery } from "../apollo/multisig";

const GET_MULTISIG_ADDRESS = gql`
  query GetMultisigAddress($account: String!) {
    multisigAddress(account: $account) {
      signatories
      threshold
    }
  }
`;

export default function useMultisigAddressFromGraphql(address) {
  const { data, loading, error } = useMultisigQuery(GET_MULTISIG_ADDRESS, {
    variables: { account: address },
    skip: !address,
  });

  return {
    result: !address || loading || error ? null : data?.multisigAddress ?? null,
    loading,
  };
}
