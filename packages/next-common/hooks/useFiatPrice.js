import { gql } from "@apollo/client";
import { useChain } from "next-common/context/chain";
import { useDoTreasuryEcoLazyQuery } from "next-common/hooks/apollo";
import Chains from "next-common/utils/consts/chains";
import { find } from "lodash-es";
import { useEffect } from "react";

const GET_TREASURIES = gql`
  query GetTreasuries {
    treasuries {
      chain
      price
    }
  }
`;

const GET_PRICE = gql`
  query GetPrice($symbol: String!) {
    prices(symbol: $symbol) {
      price
      symbol
    }
  }
`;

const CHAIN_VALUE_TREASURY_MAP = {
  [Chains.bifrostPolkadot]: Chains.bifrost,
  [Chains.collectives]: Chains.polkadot,
};

export function useNativeTokenPriceQuery({ poll = false } = {}) {
  const chain = useChain();

  const [getTreasuries, { data, loading }] =
    useDoTreasuryEcoLazyQuery(GET_TREASURIES);

  useEffect(() => {
    getTreasuries();
    if (!poll) {
      return;
    }

    const intervalId = setInterval(() => {
      getTreasuries();
    }, 60000);

    return () => clearInterval(intervalId);
  }, [getTreasuries, poll]);

  const treasury = find(data?.treasuries, {
    chain: CHAIN_VALUE_TREASURY_MAP[chain] || chain,
  });

  return {
    price: treasury?.price,
    loading,
  };
}

export function useFiatPriceSnapshot() {
  return useNativeTokenPriceQuery();
}

export function useFiatPriceBySymbol(symbol) {
  const [getPrice, { data, loading }] = useDoTreasuryEcoLazyQuery(GET_PRICE);

  useEffect(() => {
    getPrice({ variables: { symbol } });

    const intervalId = setInterval(() => {
      getPrice({ variables: { symbol } });
    }, 60000);

    return () => clearInterval(intervalId);
  }, [getPrice, symbol]);

  const price = find(data?.prices, {
    symbol,
  });

  return {
    price: price?.price ?? 0,
    isLoading: loading,
  };
}

export function useFiatPriceBySymbolSnapshot(symbol) {
  const [getPrice, { data, loading }] = useDoTreasuryEcoLazyQuery(GET_PRICE);

  useEffect(() => {
    getPrice({ variables: { symbol } });
  }, [getPrice, symbol]);

  const price = find(data?.prices, {
    symbol,
  });

  return {
    price: price?.price ?? 0,
    isLoading: loading,
  };
}
