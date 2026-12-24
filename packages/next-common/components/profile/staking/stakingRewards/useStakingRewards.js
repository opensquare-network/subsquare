import { useState, useEffect } from "react";
import { gql, request } from "graphql-request";
import { useChainSettings } from "next-common/context/chain";
import { defaultPageSize } from "next-common/utils/constants";

const stakingRewardsQuery = gql`
  query GetAccountStakingRewards(
    $limit: Int!
    $offset: Int!
    $address: String
  ) {
    stakingRewards(limit: $limit, offset: $offset, address: $address) {
      items {
        amount
        dest
        era
        indexer {
          blockHeight
          blockTime
          eventIndex
          extrinsicIndex
          blockHash
        }
        validator
        bonded
        isValidator
        who
      }
      total
    }
  }
`;

export default function useStakingRewards(
  address,
  page = 0,
  pageSize = defaultPageSize,
) {
  const { graphqlApiSubDomain, assethubMigration } = useChainSettings();
  const [state, setState] = useState(null);

  const graphqlApiDomain =
    assethubMigration?.graphqlApiSubDomain || graphqlApiSubDomain;
  const accountKey =
    address && graphqlApiDomain ? `${graphqlApiDomain}|${address}` : null;
  const key = `${accountKey}|${pageSize}|${page}`;
  const total = state?.accountKey === accountKey ? state.total : null;
  const current = state?.key === key ? state : null;
  // A confirmed zero also answers page one when the pager resets to it.
  const empty =
    page === 0 && total === 0 && state.pageSize === pageSize && !state.error;
  const loading = Boolean(accountKey && !current && !empty);

  useEffect(() => {
    if (!accountKey) {
      setState(null);
      return;
    }
    if (!loading) {
      return;
    }

    let active = true;
    const url = `https://${graphqlApiDomain}.statescan.io/graphql`;
    setState({ accountKey, total });

    request(url, stakingRewardsQuery, {
      limit: pageSize,
      offset: page * pageSize,
      address,
    })
      .then((data) => {
        if (!active) {
          return;
        }
        setState({
          accountKey,
          key,
          pageSize,
          total: data?.stakingRewards?.total ?? 0,
          list: data?.stakingRewards?.items ?? [],
        });
      })
      .catch((error) => {
        if (active) {
          setState({ accountKey, key, total, error });
        }
      });

    return () => {
      active = false;
    };
  }, [
    accountKey,
    address,
    graphqlApiDomain,
    key,
    loading,
    page,
    pageSize,
    total,
  ]);

  return {
    list: current?.list ?? [],
    total,
    loading,
    error: current?.error ?? null,
    retry: () => setState({ accountKey, total }),
  };
}
