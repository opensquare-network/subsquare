import { getRelayChain } from "next-common/utils/chain";
import { createContext, useContext } from "react";
import { useChain } from "../chain";
import usePeopleChainApi from "./usePeopleChainApi";
import Chains from "next-common/utils/consts/chains";

const PeopleApiContext = createContext(null);

export default function PeopleApiProvider({ children }) {
  const chain = useChain();
  const api = usePeopleChainApi(getPeopleChain(chain));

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
  if (getRelayChain(chain) === Chains.polkadot) {
    return Chains.polkadotPeople;
  }

  if (getRelayChain(chain) === Chains.kusama) {
    return Chains.kusamaPeople;
  }

  if (getRelayChain(chain) === Chains.westend) {
    return Chains.westendPeople;
  }

  if (getRelayChain(chain) === Chains.paseo) {
    return Chains.paseoPeople;
  }

  return null;
}
