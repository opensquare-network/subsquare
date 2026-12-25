import { createContext, useContext } from "react";
import { useChain } from "next-common/context/chain";
import {
  useFiatPriceSnapshot,
  useNativeTokenPriceQuery,
} from "next-common/hooks/useFiatPrice";
import Chains from "next-common/utils/consts/chains";

const FiatPriceContext = createContext({ price: undefined, loading: true });

export function FiatPriceProvider({ children }) {
  const snapshot = useFiatPriceSnapshot();
  return (
    <FiatPriceContext.Provider value={snapshot}>
      {children}
    </FiatPriceContext.Provider>
  );
}

export function useFiatPrice() {
  return useContext(FiatPriceContext);
}

// Layout tooltips follow the live price independently of any nested snapshot.
const NativeTokenPriceContext = createContext(null);

function PollingNativeTokenPriceProvider({ children }) {
  const { price } = useNativeTokenPriceQuery({ poll: true });
  return (
    <NativeTokenPriceContext.Provider value={price}>
      {children}
    </NativeTokenPriceContext.Provider>
  );
}

export function NativeTokenPriceProvider({ children }) {
  const chain = useChain();
  if (![Chains.polkadot, Chains.kusama, Chains.collectives].includes(chain)) {
    return children;
  }

  return (
    <PollingNativeTokenPriceProvider>
      {children}
    </PollingNativeTokenPriceProvider>
  );
}

export function useNativeTokenPrice() {
  return useContext(NativeTokenPriceContext);
}
