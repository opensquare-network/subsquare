import { isNil } from "lodash-es";

export default function getSubmitDisabledReason({
  address,
  amountIn,
  api,
  balances,
  minimumReceived,
  payBalance,
  pools,
  quote,
  gasFee,
  isGasFeeLoading,
  swapPath,
}) {
  if (!api) {
    return "Asset Hub network is not connected yet";
  }
  if (!address) {
    return "Please connect your wallet";
  }
  if (pools.loading) {
    return "Loading liquidity pools";
  }
  if (!pools.tokenIn || !pools.tokenOut) {
    return "Please select a token pair";
  }
  if (amountIn <= 0n) {
    return "Please enter an amount";
  }
  if (quote.loading) {
    return "Fetching a swap quote";
  }
  if (quote.error) {
    return "Unable to refresh the swap quote. Please try again";
  }
  if (isNil(quote.quote) || isNil(minimumReceived)) {
    return "No quote is available for this amount";
  }
  if (!swapPath) {
    return "No swap route is available for this token pair";
  }
  if (balances.tokenInLoading) {
    return "Loading your balance";
  }
  if (payBalance.insufficient) {
    return "Insufficient balance";
  }
  if (isGasFeeLoading) {
    return "Estimating transaction fee";
  }
  if (isNil(gasFee)) {
    return "Unable to estimate transaction fee";
  }
  if (isNil(payBalance.maxAmount)) {
    return "Balance information is unavailable";
  }
  if (payBalance.insufficientFee) {
    return "Insufficient balance to pay the transaction fee";
  }
  return null;
}
