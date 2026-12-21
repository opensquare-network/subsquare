import { useMemo } from "react";
import { buildQuoteState } from "./quoteState";
import useQuotePoolData from "./useQuotePoolData";

export default function useSwapQuote({ amountIn, tokenIn, tokenOut }) {
  const { poolData, loading, error, refresh, refreshVersion } =
    useQuotePoolData(tokenIn, tokenOut);

  const state = useMemo(
    () =>
      buildQuoteState({
        amountIn,
        error,
        loading,
        poolData,
        tokenIn,
        tokenOut,
      }),
    [amountIn, error, loading, poolData, tokenIn, tokenOut],
  );
  return { ...state, refresh, refreshVersion };
}
