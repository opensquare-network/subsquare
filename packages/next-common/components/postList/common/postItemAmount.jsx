import { isNil } from "lodash-es";
import { useChainSettings } from "next-common/context/chain";
import PostItemValueAmount from "./postItemValueAmount";

export default function PostItemAmount({ amount, blockHeight, showFaitPrice }) {
  const { decimals, symbol } = useChainSettings(blockHeight);

  if (isNil(amount)) {
    return null;
  }

  return (
    <PostItemValueAmount
      amount={amount}
      decimals={decimals}
      symbol={symbol}
      showFaitPrice={showFaitPrice}
    />
  );
}
