import { getRelayChain } from "next-common/utils/chain";
import React, { createContext, useContext } from "react";
import { useChain } from "../chain";
import useSystemChainApi from "next-common/hooks/chain/useSystemChainApi";
import Chains from "next-common/utils/consts/chains";

const PeopleApiContext = createContext(null);

export default function PeopleApiProvider({ children }) {
  const chain = useChain();
  const api = useSystemChainApi(getPeopleChain(chain));

  return (
    <PeopleApiContext.Provider value={{ api }}>
      {children}
    </PeopleApiContext.Provider>
  );
}

export function usePeopleApi() {
  const { api } = useContext(PeopleApiContext) || {};
  return api;
}

export function getPeopleChain(chain) {
  const relay = getRelayChain(chain);
  if (relay === Chains.polkadot) {
    return Chains.polkadotPeople;
  }

  if (relay === Chains.kusama) {
    return Chains.kusamaPeople;
  }

  if (relay === Chains.westend) {
    return Chains.westendPeople;
  }

  if (relay === Chains.paseo) {
    return Chains.paseoPeople;
  }

  return null;
}
