import {
  isCollectivesChain,
  isKusamaChain,
  isPolkadotChain,
} from "next-common/utils/chain";
import React, { createContext, useContext } from "react";
import { useChain } from "../chain";
import useSystemChainApi from "next-common/hooks/chain/useSystemChainApi";
import Chains from "next-common/utils/consts/chains";

const CoretimeApiContext = createContext(null);

export default function CoretimeApiProvider({ children }) {
  const chain = useChain();
  const api = useSystemChainApi(getCoretimeChain(chain));

  return (
    <CoretimeApiContext.Provider value={{ api }}>
      {children}
    </CoretimeApiContext.Provider>
  );
}

export function useCoretimeApi() {
  const { api } = useContext(CoretimeApiContext) || {};
  return api;
}

export function getCoretimeChain(chain) {
  if (isPolkadotChain(chain) || isCollectivesChain(chain)) {
    return Chains.polkadotCoretime;
  }

  if (isKusamaChain(chain)) {
    return Chains.kusamaCoretime;
  }

  return null;
}
