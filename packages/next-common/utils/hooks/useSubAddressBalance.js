import BigNumber from "bignumber.js";
import useSubStorage from "next-common/hooks/common/useSubStorage";

export default function useSubAddressBalance(address) {
  const { loading, result: account } = useSubStorage(
    "system",
    "account",
    [address],
    {
      skip: !address,
    },
  );
  const balance = account
    ? new BigNumber(account.data?.free?.toJSON() || 0)
        .plus(account.data?.reserved?.toJSON() || 0)
        .toString()
    : 0;

  return { balance, isLoading: loading };
}
