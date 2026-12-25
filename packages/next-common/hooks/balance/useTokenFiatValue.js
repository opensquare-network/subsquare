import { useChainSettings } from "next-common/context/chain";
import BigNumber from "bignumber.js";
import { abbreviateBigNumber, toPrecisionNumber } from "next-common/utils";
import { useNativeTokenPrice } from "next-common/context/fiatPrice";
import { isNil } from "lodash-es";
import { useMemo } from "react";

export default function useTokenFiatValue(value, symbol) {
  const price = useNativeTokenPrice();
  const chainConfig = useChainSettings();
  const tokenAmount = toPrecisionNumber(value, chainConfig.decimals);

  const tokenFiatValue = useMemo(() => {
    if (isNil(price) || !value || chainConfig.symbol !== symbol) {
      return null;
    }

    return abbreviateBigNumber(BigNumber(tokenAmount).multipliedBy(price));
  }, [chainConfig.symbol, price, symbol, tokenAmount, value]);

  return tokenFiatValue;
}
