import { useCallback, useReducer } from "react";
import { gql, request } from "graphql-request";
import { useChainSettings } from "next-common/context/chain";
import useAsyncQuery from "next-common/hooks/useAsyncQuery";

const nominationsQuery = gql`
  query GetAccountStakingNominations($address: String!) {
    stakingNominations(address: $address) {
      validators {
        active
        address
        nominator_stake
        total_stake
        self_stake
        commission
        nominator_count
      }
    }
  }
`;

function getValidators(data) {
  if (data?.stakingNominations === null) return [];
  const validators = data?.stakingNominations?.validators;
  if (!Array.isArray(validators)) {
    throw new Error("Invalid staking nominations response");
  }
  return validators;
}

export default function useStakingNominations(address) {
  const { graphqlApiSubDomain, assethubMigration } = useChainSettings();
  const stakingSubDomain =
    assethubMigration?.graphqlApiSubDomain || graphqlApiSubDomain;
  const enabled = Boolean(address && stakingSubDomain);
  const [attempt, retry] = useReducer((n) => n + 1, 0);
  const load = useCallback(() => {
    const url = `https://${stakingSubDomain}.statescan.io/graphql`;
    return request(url, nominationsQuery, { address });
    // A retry starts a fresh query for the same address and domain.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [address, stakingSubDomain, attempt]);
  const result = useAsyncQuery(enabled ? load : null, getValidators);

  return {
    list: result?.value ?? [],
    loading: enabled && !result,
    failed: result?.failed ?? false,
    retry,
  };
}
